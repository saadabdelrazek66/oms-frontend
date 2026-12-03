/**
 * Centralized frontend validation mirroring backend Pricing FormRequests.
 */

const DECIMAL_2_REGEX = /^\d+(\.\d{1,2})?$/
const CODE_REGEX = /^[A-Za-z0-9\-_]+$/
const HEX_REGEX = /^#([a-fA-F0-9]{6}|[a-fA-F0-9]{3})$/

export function validateCategoryForm(form) {
  const errors = {}
  const name = String(form.name || '').trim()

  if (!name) {
    errors.name = 'اسم تصنيف الخدمة مطلوب.'
  } else if (name.length < 2) {
    errors.name = 'اسم التصنيف يجب أن يكون حرفين على الأقل.'
  } else if (name.length > 150) {
    errors.name = 'اسم التصنيف يجب ألا يتجاوز 150 حرفاً.'
  }

  if (form.color && !HEX_REGEX.test(String(form.color).trim())) {
    errors.color = 'كود اللون يجب أن يكون بتنسيق HEX صالح.'
  }

  if (form.description && String(form.description).length > 500) {
    errors.description = 'وصف التصنيف يجب ألا يتجاوز 500 حرف.'
  }

  return errors
}

export function validateServiceForm(form) {
  const errors = {}
  const name = String(form.name || '').trim()
  const code = String(form.code || '').trim()
  const priceStr = String(form.unit_price ?? '').trim()
  const priceNum = Number(form.unit_price)

  if (!name) {
    errors.name = 'اسم الخدمة مطلوب.'
  } else if (name.length < 2) {
    errors.name = 'اسم الخدمة يجب أن يكون حرفين على الأقل.'
  } else if (name.length > 191) {
    errors.name = 'اسم الخدمة يجب ألا يتجاوز 191 حرفاً.'
  }

  if (code) {
    if (code.length > 40) {
      errors.code = 'كود الخدمة يجب ألا يتجاوز 40 حرفاً.'
    } else if (!CODE_REGEX.test(code)) {
      errors.code = 'الكود يقبل حروفاً إنجليزية وأرقاماً وشرطات (- أو _) فقط.'
    }
  }

  if (!form.billing_type) {
    errors.billing_type = 'يرجى تحديد نوع التسعير.'
  }

  if (!priceStr || Number.isNaN(priceNum) || priceNum <= 0) {
    errors.unit_price = 'سعر الخدمة مطلوب ويجب أن يكون أكبر من صفر.'
  } else if (priceNum > 999999999.99) {
    errors.unit_price = 'السعر يتجاوز الحد الأقصى المسموح به.'
  } else if (!DECIMAL_2_REGEX.test(priceStr)) {
    errors.unit_price = 'السعر يجب ألا يتجاوز منزلتين عشريتين.'
  }

  const rawList = Array.isArray(form.deliverables) ? form.deliverables : []
  const validBullets = rawList.map((d) => String(d || '').trim()).filter((d) => d !== '')

  if (validBullets.length === 0) {
    errors.deliverables = 'يجب إضافة نقطة واحدة على الأقل توضح ما توفره الخدمة.'
  } else if (validBullets.length > 30) {
    errors.deliverables = 'الحد الأقصى 30 نقطة تفصيلية لكل خدمة.'
  } else {
    const tooShort = validBullets.find((b) => b.length < 2)
    const tooLong = validBullets.find((b) => b.length > 255)
    if (tooShort) {
      errors.deliverables = 'كل نقطة في تفاصيل الخدمة يجب أن تحتوي على حرفين على الأقل.'
    } else if (tooLong) {
      errors.deliverables = 'طول النقطة الواحدة يجب ألا يتجاوز 255 حرفاً.'
    }
  }

  return errors
}

export function validateBulkAdjustmentForm(form) {
  const errors = {}
  const valStr = String(form.adjustment_value ?? '').trim()
  const valNum = Number(form.adjustment_value)

  if (!form.adjustment_type) {
    errors.adjustment_type = 'يرجى تحديد نوع التعديل السعري.'
  }

  if (!valStr || Number.isNaN(valNum) || valNum <= 0) {
    errors.adjustment_value = 'قيمة التعديل مطلوبة ويجب أن تكون أكبر من صفر.'
  } else if (!DECIMAL_2_REGEX.test(valStr)) {
    errors.adjustment_value = 'قيمة التعديل يجب ألا تتجاوز منزلتين عشريتين.'
  } else if (form.adjustment_type === 'percentage_increase' && valNum > 500) {
    errors.adjustment_value = 'نسبة الزيادة لا يمكن أن تتجاوز 500%.'
  } else if (form.adjustment_type === 'percentage_decrease' && valNum >= 100) {
    errors.adjustment_value = 'نسبة التخفيض يجب أن تكون أقل من 100%.'
  } else if (valNum > 99999999.99) {
    errors.adjustment_value = 'قيمة التعديل تتجاوز الحد الأقصى المسموح به.'
  }

  if (form.scope_type === 'category' && !form.category_id) {
    errors.category_id = 'يرجى اختيار التصنيف المستهدف.'
  }

  if (form.scope_type === 'selected' && (!Array.isArray(form.service_ids) || form.service_ids.length === 0)) {
    errors.service_ids = 'يرجى تحديد خدمة واحدة على الأقل لتطبيق التعديل عليها.'
  }

  if (form.reason && String(form.reason).length > 500) {
    errors.reason = 'سبب التعديل يجب ألا يتجاوز 500 حرف.'
  }

  return errors
}

export function validateQuotationForm(form, clientMode = 'registered') {
  const errors = {}
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (!form.document_type) {
    errors.document_type = 'يرجى اختيار نوع المستند.'
  }

  if (!form.issue_date) {
    errors.issue_date = 'تاريخ الإصدار مطلوب.'
  }

  if (form.valid_until && form.issue_date && form.valid_until < form.issue_date) {
    errors.valid_until = 'تاريخ الصلاحية يجب أن يكون مساوياً لتاريخ الإصدار أو بعده.'
  }

  if (clientMode === 'registered') {
    if (!form.client_id) {
      errors.client_id = 'يرجى اختيار العميل المسجل من القائمة.'
    }
  } else {
    const cName = String(form.client_name || '').trim()
    if (!cName) {
      errors.client_name = 'اسم العميل أو الجهة مطلوب.'
    } else if (cName.length < 2) {
      errors.client_name = 'اسم العميل يجب أن يكون حرفين على الأقل.'
    }
  }

  if (form.client_email && !emailRegex.test(String(form.client_email).trim())) {
    errors.client_email = 'صيغة البريد الإلكتروني غير صحيحة.'
  }

  const items = Array.isArray(form.items) ? form.items : []
  if (items.length === 0) {
    errors.items = 'يجب إضافة خدمة واحدة على الأقل إلى العرض.'
  } else {
    let subtotal = 0
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      const sName = String(it.service_name || '').trim()
      const qty = Number(it.quantity)
      const price = Number(it.unit_price)
      const qtyStr = String(it.quantity ?? '').trim()
      const priceStr = String(it.unit_price ?? '').trim()

      if (!sName || sName.length < 2) {
        errors[`items_${i}_service_name`] = `اسم الخدمة في البند رقم (${i + 1}) يجب أن يكون حرفين على الأقل.`
        errors.items = errors.items || errors[`items_${i}_service_name`]
      }
      if (!qtyStr || Number.isNaN(qty) || qty <= 0 || !DECIMAL_2_REGEX.test(qtyStr)) {
        errors[`items_${i}_quantity`] = `الكمية في البند رقم (${i + 1}) يجب أن تكون أكبر من صفر.`
        errors.items = errors.items || errors[`items_${i}_quantity`]
      }
      if (priceStr === '' || Number.isNaN(price) || price < 0 || !DECIMAL_2_REGEX.test(priceStr)) {
        errors[`items_${i}_unit_price`] = `سعر الوحدة في البند رقم (${i + 1}) غير صالح.`
        errors.items = errors.items || errors[`items_${i}_unit_price`]
      }
      if (Array.isArray(it.deliverables)) {
        const badBullet = it.deliverables.some((d) => String(d || '').trim().length === 1)
        if (badBullet) {
          errors.items = errors.items || `النقاط التفصيلية في البند رقم (${i + 1}) يجب أن تكون حرفين على الأقل.`
        }
      }
      if (Number.isFinite(qty) && Number.isFinite(price)) {
        subtotal += qty * price
      }
    }

    const discVal = Number(form.discount_value || 0)
    const discStr = String(form.discount_value ?? '0').trim()
    if (form.discount_type && form.discount_type !== 'none') {
      if (Number.isNaN(discVal) || discVal < 0 || (discStr !== '' && !DECIMAL_2_REGEX.test(discStr))) {
        errors.discount_value = 'قيمة الخصم غير صالحة.'
      } else if (form.discount_type === 'percentage' && discVal > 100) {
        errors.discount_value = 'نسبة الخصم لا يمكن أن تتجاوز 100%.'
      } else if (form.discount_type === 'fixed' && discVal > subtotal) {
        errors.discount_value = 'قيمة الخصم الثابت لا يمكن أن تتجاوز المجموع الفرعي.'
      }
    }
  }

  const taxRate = Number(form.tax_rate || 0)
  const taxStr = String(form.tax_rate ?? '0').trim()
  if (Number.isNaN(taxRate) || taxRate < 0 || taxRate > 100 || (taxStr !== '' && !DECIMAL_2_REGEX.test(taxStr))) {
    errors.tax_rate = 'نسبة الضريبة يجب أن تكون بين 0% و 100%.'
  }

  return errors
}

export function extractServerErrors(err, fallbackMsg = 'حدث خطأ أثناء تنفيذ العملية.') {
  const fieldErrors = {}
  const responseErrors = err?.response?.data?.errors
  if (responseErrors && typeof responseErrors === 'object') {
    Object.entries(responseErrors).forEach(([key, messages]) => {
      const normalizedKey = key.replace(/\.\d+$/, '')
      if (!fieldErrors[normalizedKey]) {
        fieldErrors[normalizedKey] = Array.isArray(messages) ? messages[0] : String(messages)
      }
    })
  }
  const message =
    Object.values(fieldErrors)[0] ||
    err?.response?.data?.message ||
    fallbackMsg
  return { message, fieldErrors }
}
