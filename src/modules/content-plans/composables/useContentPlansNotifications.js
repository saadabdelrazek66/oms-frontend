import { computed } from 'vue'
import { useNotificationTemplates } from '@/composables/useNotificationTemplates'
import { useAuthStore } from '@/stores/authStore'
import alertService from '@/services/alertService'
import { buildNotificationTimeVariables } from '@/utils/timeHelper'
import { getExecutors, getPlanDisplayName, getPlanFileLink } from '../utils/planHelpers'

/**
 * Shared WhatsApp & notification message builder composable for Content Plans.
 */
export function useContentPlansNotifications(allUsersRef) {
  const authStore = useAuthStore()
  const { fetchTemplates: fetchNotificationTemplates, renderTemplate } = useNotificationTemplates()

  const currentUser = computed(() => authStore.user || {})

  const formatPhone = (phone) => {
    if (!phone) return null
    let cleaned = String(phone).replace(/[^0-9]/g, '')
    if (cleaned.startsWith('0') && cleaned.length === 11) {
      cleaned = `20${cleaned.substring(1)}`
    } else if (cleaned.startsWith('00')) {
      cleaned = cleaned.substring(2)
    }
    return cleaned
  }

  const getManagersList = () =>
    (allUsersRef.value || []).filter((u) => u.role === 'manager')

  const buildPlanTimeVars = (plan, stageKey = 'delivery', extra = {}) => {
    const rawDeadline =
      extra.stageDeadline ??
      (stageKey === 'initial'
        ? plan?.planned_initial_delivery_date || plan?.planned_delivery_date
        : stageKey === 'review'
          ? plan?.planned_review_date ||
            plan?.planned_initial_delivery_date ||
            plan?.planned_delivery_date
          : plan?.planned_delivery_date || plan?.planned_initial_delivery_date)

    return buildNotificationTimeVariables(rawDeadline, {
      completedAt: extra.completedAt ?? null,
    })
  }

  const getPlanTemplatePayload = (plan, targetUser = null, extra = {}) => {
    const clientName = plan?.client?.name || ''
    const planName = getPlanDisplayName(plan)
    const targetUserName = targetUser?.name || ''
    const finalLink = plan?.final_link || plan?.plan_file_link || ''
    const sysLink = plan?.id
      ? `${window.location.origin}/content-plans?plan=${plan.id}`
      : window.location.href
    const currentUserName = currentUser.value?.name || ''
    const notesText = plan?.notes || extra.notes || ''
    const stageKey = extra.stageKey || 'delivery'
    const timeVars = buildPlanTimeVars(plan, stageKey, extra)
    const delayDuration =
      extra.delay_duration ||
      (timeVars.time_remaining && timeVars.time_remaining !== 'غير محدد'
        ? timeVars.time_remaining
        : 'مستحق الآن')

    return {
      employee_name: targetUserName,
      assignee_name: targetUserName,
      user_name: targetUserName,
      target_user: targetUserName,
      contact_name: targetUserName,
      reviewer_name: targetUserName,
      submitter_name: currentUserName,
      manager_name: currentUserName || 'الإدارة',
      executor_name: targetUserName || 'فريق العمل',
      client_name: clientName || 'عميلنا العزيز',
      plan_name: planName,
      start_date: plan?.start_date || '',
      delivery_date: plan?.planned_delivery_date || '',
      ...timeVars,
      delay_duration: delayDuration,
      link: sysLink,
      plan_link: sysLink,
      system_link: sysLink,
      final_link: finalLink || sysLink,
      drive_link: finalLink || sysLink,
      file_link: finalLink || sysLink,
      notes: notesText,
      rejection_notes: notesText || 'يرجى مراجعة الملاحظات بالنظام',
      rejection_reason: notesText || 'يرجى مراجعة الملاحظات بالنظام',
      ...extra,
    }
  }

  const generateWaLink = (type, plan, specificUser = null) => {
    if (!plan) return '#'
    let phone = ''
    let message = ''
    let targetUser = specificUser
    const planName = getPlanDisplayName(plan)
    const clientName = plan.client?.name || ''
    const finalLink = plan.final_link || plan.plan_file_link || ''

    switch (type) {
      case 'plan_assigned': {
        targetUser = targetUser || plan.users?.find((u) => u.pivot?.task_role === 'responsible')
        const payload = getPlanTemplatePayload(plan, targetUser, { stageKey: 'initial' })
        message = renderTemplate(
          'plan_assigned',
          payload,
          () =>
            `مرحباً ${targetUser?.name || ''}،\nتم إسناد خطة جديدة لك لعميل (*${clientName}*).\n📌 الخطة: ${planName}\n⏰ آخرك في التسليم: ${payload.deadline}\n⌛ الموقف الزمني: ${payload.time_remaining}\nيرجى الدخول للنظام والبدء في الإنجاز.`,
        )
        break
      }

      case 'review_needed': {
        targetUser = targetUser || plan.users?.find((u) => u.pivot?.task_role === 'reviewer')
        const payload = getPlanTemplatePayload(plan, targetUser, { stageKey: 'review' })
        message = renderTemplate(
          'plan_review_needed',
          payload,
          () =>
            `مرحباً ${targetUser?.name || ''}،\nيوجد خطة لعميل (*${clientName}*) بانتظار مراجعتك الداخلية الآن.\n📌 الخطة: ${planName}\n⏰ آخرك لإنهاء المراجعة: ${payload.deadline}\n⌛ المتبقي: ${payload.time_remaining}\n🔗 الرابط: ${finalLink}`,
        )
        break
      }

      case 'plan_rejected': {
        targetUser = targetUser || plan.users?.find((u) => u.pivot?.task_role === 'responsible')
        const payload = getPlanTemplatePayload(plan, targetUser, { stageKey: 'review' })
        message = renderTemplate(
          'plan_rejected',
          payload,
          () =>
            `مرحباً ${targetUser?.name || ''}،\nتم رفض خطة العميل (*${clientName}*).\n📌 الخطة: ${planName}\n⏰ الديدلاين: ${payload.deadline} (${payload.time_remaining})\nيرجى الدخول للنظام لقراءة الملاحظات وتعديلها.`,
        )
        break
      }

      case 'plan_approved': {
        targetUser = targetUser || plan.users?.find((u) => u.pivot?.task_role === 'responsible')
        const payload = getPlanTemplatePayload(plan, targetUser, { stageKey: 'delivery' })
        message = renderTemplate(
          'plan_approved_internal',
          payload,
          () =>
            `مرحباً ${targetUser?.name || ''}،\nتمت الموافقة على خطة العميل (*${clientName}*).\n📌 الخطة: ${planName}\n⏰ آخرك للتسليم النهائي: ${payload.deadline}\n⌛ المتبقي: ${payload.time_remaining}\nالخطة جاهزة الآن للتسليم النهائي، يرجى المتابعة وتسليمها.`,
        )
        break
      }

      case 'plan_delayed': {
        const roleToBlame = plan.status === 'under_review' ? 'reviewer' : 'responsible'
        targetUser = targetUser || plan.users?.find((u) => u.pivot?.task_role === roleToBlame)
        const stageKey = plan.status === 'under_review' ? 'review' : 'delivery'
        const payload = getPlanTemplatePayload(plan, targetUser, { stageKey })
        message = renderTemplate(
          'plan_delayed_alert',
          payload,
          () =>
            `مرحباً ${targetUser?.name || ''}،\n-- تنبيه بتأخير إنجاز خطة العميل (*${clientName}*) عن الموعد المحدد (${payload.deadline}).\n⌛ الحالة الحالية: ${payload.time_remaining}\nيرجى سرعة الإنجاز لتجنب تعطيل العمل.`,
        )
        break
      }

      case 'client_delivery': {
        phone = plan.client?.phone
        const payload = getPlanTemplatePayload(plan, null, {
          stageKey: 'delivery',
          completedAt: plan.actual_delivery_date || new Date(),
          client_name: clientName || 'عميلنا العزيز',
          notes: plan.notes ? `\n📝 ملاحظات: ${plan.notes}` : '',
        })
        message = renderTemplate(
          'client_final_delivery',
          payload,
          () =>
            `مرحباً بك عميلنا العزيز (*${clientName}*)،\nتم اعتماد خطة العمل الخاصة بك بنجاح.\nيمكنك الاطلاع عليها من الرابط التالي:\n${finalLink}\n\nنسعد بخدمتكم.`,
        )
        break
      }

      case 'manager_delivery':
      case 'manager_details_updated': {
        targetUser = targetUser || getManagersList()[0]
        const payload = getPlanTemplatePayload(plan, targetUser, {
          stageKey: 'delivery',
          completedAt: plan.actual_delivery_date || new Date(),
          manager_name: targetUser?.name || 'يا مدير',
          notes: plan.notes ? `📝 الملاحظات: ${plan.notes}` : '',
        })
        message = renderTemplate(
          'manager_delivery',
          payload,
          () =>
            `مرحباً ${targetUser?.name || 'يا مدير'}،\n✅ تم التسليم النهائي لخطة العميل (*${clientName}*) بنجاح.\n\n📌 *اسم الخطة:* ${planName}\n⏰ *الموعد المخطط:* ${payload.deadline}\n⌛ *موقف الالتزام:* ${payload.time_remaining}\n🔗 *رابط التسليم النهائي:* ${finalLink || 'لم يُحدد'}\n` +
            (plan.notes ? `📝 *الملاحظات:* ${plan.notes}\n` : '') +
            `\nتم اعتماد الخطة وتسليمها للعميل بنجاح.`,
        )
        break
      }

      case 'executors_start': {
        targetUser = targetUser || getExecutors(plan)[0] || null
        const payload = getPlanTemplatePayload(plan, targetUser, { stageKey: 'delivery' })
        message = renderTemplate(
          'executors_start',
          {
            ...payload,
            executor_name: targetUser?.name || 'فريق العمل',
          },
          () =>
            `مرحباً ${targetUser?.name || ''}،\nتم اعتماد وتسليم خطة العميل (*${clientName}*).\n⏰ موعد تسليم الخطة: ${payload.deadline} (${payload.time_remaining})\nيرجى البدء في مهام التنفيذ الخاصة بك.\nرابط الخطة: ${finalLink}`,
        )
        break
      }
    }

    if (type !== 'client_delivery' && targetUser) phone = targetUser.phone
    const formattedPhone = formatPhone(phone)
    if (!formattedPhone) return null
    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`
  }

  const getClientDeliveryMessage = (plan) => {
    if (!plan) return ''
    const clientName = plan.client?.name || ''
    const planName = getPlanDisplayName(plan)
    const finalLink = plan.final_link || plan.plan_file_link || ''
    const notes = plan.notes || ''
    const sysLink = plan.id ? `${window.location.origin}/content-plans?plan=${plan.id}` : ''
    const timeVars = buildPlanTimeVars(plan, 'delivery', {
      completedAt: plan.actual_delivery_date || new Date(),
    })

    const fallback = () => {
      let msg = `-- *تنبيه من فريق العمل - نظام Octo Space*\n\nمرحباً بكم فريق عمل (*${clientName || 'عميلنا العزيز'}*)،\n`
      msg += `يسعدنا إبلاغكم بأنه قد تم الاعتماد والتسليم النهائي لخطة العمل (*${planName}*) بنجاح 🎉✅.\n\n`
      if (finalLink) msg += `🔗 *رابط الاطلاع على الخطة المعتمدة:* ${finalLink}\n`
      if (notes) msg += `📝 *ملاحظات مرفقة:* ${notes}\n`
      msg += `\nجاهزون للبدء والتنفيذ ونسعد بتواصلكم دائماً. 🙏`
      return msg
    }

    return renderTemplate(
      'client_final_delivery',
      {
        ...timeVars,
        client_name: clientName || 'العميل',
        plan_name: planName,
        final_link: finalLink || 'رابط الخطة المعتمدة',
        drive_link: finalLink || '',
        file_link: finalLink || '',
        link: finalLink || sysLink,
        notes: notes || 'لا توجد ملاحظات إضافية',
      },
      fallback,
      false,
    )
  }

  const getClientReviewMessage = (plan, contactName = '') => {
    if (!plan) return ''
    const clientName = plan.client?.name || ''
    const planName = getPlanDisplayName(plan)
    const fileLink = getPlanFileLink(plan) || plan.final_link || ''
    const namePart = contactName
      ? `أستاذ/ة ${contactName}`
      : clientName
        ? `فريق عمل ${clientName}`
        : 'عميلنا العزيز'
    const notes = plan.notes || ''
    const sysLink = plan.id ? `${window.location.origin}/content-plans?plan=${plan.id}` : ''
    const timeVars = buildPlanTimeVars(plan, 'delivery')

    const fallback = () => {
      let msg = `-- *تنبيه من فريق العمل - نظام Octo Space*\n\nمرحباً ${namePart}،\n`
      msg += `يسعدنا إبلاغكم بأنه قد تمت المراجعة الداخلية لخطة العمل (*${planName}*) بنجاح ✅.\n\n`
      msg += `الخطة الآن جاهزة وبانتظار مراجعتكم الكريمة وملاحظاتكم للبدء في النشر أو التعديل حسب توجيهاتكم.\n`
      if (fileLink) msg += `\n🔗 *رابط الاطلاع على الخطة:* ${fileLink}\n`
      if (notes) msg += `📝 *ملاحظات مرفقة:* ${notes}\n`
      msg += `\nنسعد بملاحظاتكم وتواصلكم دائماً. 🙏`
      return msg
    }

    return renderTemplate(
      'client_review_done',
      {
        ...timeVars,
        contact_name: namePart,
        employee_name: namePart,
        user_name: namePart,
        client_name: clientName || 'العميل',
        plan_name: planName,
        file_link: fileLink || 'رابط الخطة غير متاح',
        drive_link: fileLink || 'رابط الخطة غير متاح',
        final_link: fileLink || 'رابط الخطة غير متاح',
        link: fileLink || sysLink,
        notes: notes || 'لا توجد ملاحظات إضافية',
      },
      fallback,
      false,
    )
  }

  const getClientContactWaLink = (plan, phone, contactName = '') => {
    if (!plan || !phone) return '#'
    const digits = String(phone).replace(/[^0-9+]/g, '').replace(/^00/, '+')
    const normalized = digits.startsWith('+')
      ? digits.slice(1)
      : digits.startsWith('0')
        ? `20${digits.slice(1)}`
        : digits
    const message = getClientReviewMessage(plan, contactName)
    return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
  }

  const notifyClientGroup = async (grp, plan, type = 'review_done') => {
    if (!grp || !grp.url) {
      alertService.smartToast('رابط الجروب غير متاح')
      return
    }
    const message =
      type === 'delivery' ? getClientDeliveryMessage(plan) : getClientReviewMessage(plan)
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(message)
        alertService.smartToast(
          `تم نسخ رسالة ${type === 'delivery' ? 'التسليم' : 'المراجعة'} بنجاح! جاري فتح الجروب للصقها 📋✅`,
        )
      } else {
        alertService.smartToast('جاري فتح الجروب...')
      }
    } catch {
      alertService.smartToast('جاري فتح الجروب...')
    }
    window.open(grp.url, '_blank', 'noopener,noreferrer')
  }

  return {
    fetchNotificationTemplates,
    getManagersList,
    generateWaLink,
    getClientDeliveryMessage,
    getClientReviewMessage,
    getClientContactWaLink,
    notifyClientGroup,
  }
}
