import { createRouter, createWebHistory } from 'vue-router'
import { canManageAccounts, canManagePlans, can, canAny } from '../utils/permissions'
import { useAuthStore } from '../stores/authStore'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'login',
      component: () => import('../views/LoginView.vue'),
    },
    {
      path: '/app',
      component: () => import('../layouts/DashboardLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: '/manager/dashboard',
          name: 'manager-dashboard',
          component: () => import('../views/ManagerDashboard.vue'),
          meta: { role: 'manager', title: 'الرئيسية' },
        },
        {
          path: '/manager/departments',
          name: 'manager-departments',
          component: () => import('../views/DepartmentsManager.vue'),
          meta: { permission: 'departments.view' },
        },
        {
          path: '/manager/users',
          name: 'manager-users',
          component: () => import('../views/UsersManagement.vue'),
          meta: { permission: 'users.view' },
        },
        {
          path: '/employee/dashboard',
          name: 'employee-dashboard',
          component: () => import('../views/EmployeeDashboard.vue'),
          meta: { role: 'employee', title: 'الرئيسية' },
        },
        {
          path: '/manager/clients',
          alias: '/clients',
          name: 'manager-clients',
          component: () => import('../views/ClientsManager.vue'),
          meta: { permission: 'clients.view' },
        },
        {
          path: '/content-plans',
          name: 'content-plans',
          component: () => import('../views/ContentPlans.vue'),
          meta: { permission: 'plans.view' },
        },
        {
          path: '/app/client-vault',
          name: 'ClientVault',
          component: () => import('../views/ClientVault.vue'),
          meta: { requiresAuth: true, permission: 'vault.view' },
        },
        {
          path: '/finance',
          name: 'finance-manager',
          component: () => import('@/views/FinanceManager.vue'),
          meta: { title: 'الخزينة والحسابات المركزية', permission: 'finance.view' },
        },
        {
          path: '/pricing',
          name: 'pricing-module',
          component: () => import('@/modules/pricing/views/PricingDashboard.vue'),
          meta: { title: 'التسعير وعروض الأسعار', permissions: ['pricing.view', 'quotations.view'] },
        },
        {
          path: '/attendance',
          name: 'attendance-module',
          component: () => import('@/modules/attendance/views/AttendanceDashboard.vue'),
          meta: {
            title: 'الحضور والانصراف',
            permissions: [
              'attendance.clock',
              'attendance.view_own',
              'attendance.view_team',
              'attendance.manage_reviews',
              'attendance.manage_settings',
            ],
          },
        },
        {
          path: '/leaves',
          name: 'leaves-module',
          component: () => import('@/modules/leaves/views/LeavesDashboard.vue'),
          meta: {
            title: 'إدارة الإجازات والأرصدة',
            permissions: [
              'leaves.view_own',
              'leaves.apply',
              'leaves.view_team',
              'leaves.approve',
              'leaves.manage_balances',
              'leaves.manage_settings',
            ],
          },
        },
        {
          path: '/performance',
          name: 'performance-module',
          component: () => import('@/modules/performance/views/PerformanceDashboard.vue'),
          meta: {
            title: 'النقاط والتقييم',
            permissions: ['performance.view_own', 'performance.view_team', 'performance.manage'],
          },
        },
        {
          path: '/plan-contents',
          name: 'PlanContents',
          component: () => import('../views/PlanBoardsList.vue'),
          meta: { permission: 'posts.view' },
        },
        {
          path: '/plan-board/:id',
          name: 'PlanBoard',
          component: () => import('../views/SpreadsheetBoard.vue'),
          meta: { title: 'لوحة منشورات الخطة' },
        },
        {
          path: '/today-board',
          name: 'TodayBoard',
          component: () => import('@/views/TodayBoard.vue'),
          meta: { title: 'خطة اليوم (الساعات)', permission: 'workload.view' },
        },
        {
          path: '/my-tasks',
          name: 'EmployeeTasks',
          component: () => import('@/views/EmployeeTasks.vue'),
          meta: { title: 'تسليمات الخطط' },
        },
        {
          path: '/projects',
          name: 'Projects',
          component: () => import('@/views/Projects.vue'),
          meta: { title: 'المشاريع', permission: 'projects.view' },
        },
        {
          path: '/projects/:id',
          name: 'ProjectDetails',
          component: () => import('../views/ProjectDetails.vue'),
          props: true,
          meta: { permission: 'projects.view' },
        },
        {
          path: '/quick-tasks',
          name: 'QuickTasksBoard',
          component: () => import('../views/QuickTasksBoard.vue'),
          meta: { title: 'المهام السريعة', permission: 'quick_tasks.view' },
        },
        {
          path: '/system-logs',
          name: 'SystemLogs',
          component: () => import('../views/SystemLogs.vue'),
          meta: {
            requiresAuth: true,
            permission: 'logs.view',
          },
        },
        {
          path: '/settings',
          name: 'Settings',
          component: () => import('@/views/Settings.vue'),
          meta: {
            requiresAuth: true,
            role: 'manager',
            title: 'إعدادات النظام',
          },
        },
        {
          path: '/settings/notification-templates',
          alias: '/notification-templates',
          name: 'NotificationTemplates',
          component: () => import('@/views/NotificationTemplatesManager.vue'),
          meta: {
            requiresAuth: true,
            role: 'manager',
            title: 'قوالب الرسائل والواتساب',
          },
        },
        {
          path: '/subscriptions',
          name: 'Subscriptions',
          component: () => import('@/modules/subscriptions/views/SubscriptionsDashboard.vue'),
          meta: {
            requiresAuth: true,
            permission: 'subscriptions.view',
            title: 'اشتراكات الشركة والتجديدات',
          },
        },
        {
          path: '/trash',
          name: 'TrashBin',
          component: () => import('@/views/TrashBin.vue'),
          meta: {
            requiresAuth: true,
            permission: 'trash.view',
            title: 'سلة المهملات',
          },
        },
        {
          path: '/archive',
          name: 'ArchiveDrive',
          component: () => import('@/modules/archive/views/ArchiveDrive.vue'),
          meta: {
            requiresAuth: true,
            permission: 'archive.view',
            title: 'الأرشيف المركزي',
          },
        },
        {
          path: '/content-plans/:id',
          name: 'ContentPlanRedirect',
          redirect: (to) => {
            const authStore = useAuthStore()
            if (authStore.isManagerOrAM) {
              return { path: '/content-plans', query: { plan_id: to.params.id } }
            }
            return { path: `/plan-board/${to.params.id}` }
          },
        },
        {
          path: '/plans/:id',
          name: 'PlanLegacyRedirect',
          redirect: (to) => {
            const authStore = useAuthStore()
            if (authStore.isManagerOrAM) {
              return { path: '/content-plans', query: { plan_id: to.params.id } }
            }
            return { path: `/plan-board/${to.params.id}` }
          },
        },
        {
          path: '/plans',
          redirect: '/content-plans',
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      redirect: () => {
        const authStore = useAuthStore()
        return authStore.isAuthenticated ? authStore.defaultDashboard : '/'
      },
    },
  ],
})

// Navigation Guard
router.beforeEach((to) => {
  const authStore = useAuthStore()
  authStore.syncFromStorage()

  const token = authStore.token
  const role = authStore.role
  const user = authStore.user

  // إذا كان هناك توكن لكن بيانات المستخدم والدور غير صالحة إطلاقاً
  if (token && !role) {
    authStore.clearSession()
    if (to.path !== '/') return '/'
    return
  }

  const defaultDashboard = authStore.defaultDashboard

  // التحقق إذا كان المسار أو أي من آبائه يحتاج تسجيل دخول
  if (to.matched.some((record) => record.meta.requiresAuth)) {
    if (!token) {
      if (to.path !== '/') return '/'
      return
    }

    // فحص مسار العملاء: السماح للمدير أو Account Manager أو Sales
    if (to.matched.some((record) => record.meta.canManageAccounts) || to.path === '/manager/clients' || to.path === '/clients') {
      const allowed = canManageAccounts(user) || authStore.isManagerOrAM || authStore.isSales
      if (allowed) {
        return
      } else {
        if (to.path !== defaultDashboard) return defaultDashboard
        return
      }
    }

    // فحص مسار الخطط: السماح فقط للمدير أو Account Manager
    if (to.matched.some((record) => record.meta.canManagePlans) || to.path === '/content-plans') {
      const allowed = canManagePlans(user) || authStore.isManagerOrAM
      if (allowed) {
        return
      } else {
        const plansFallback = role === 'manager' ? '/manager/dashboard' : '/my-tasks'
        if (to.path !== plansFallback) return plansFallback
        return
      }
    }

    // فحص الصلاحية الدقيقة للمسار (Fine-grained permission check) أولاً
    const requiredPermissions = to.meta.permissions || to.matched.find((r) => r.meta.permissions)?.meta.permissions
    const requiredPermission = to.meta.permission || to.matched.find((r) => r.meta.permission)?.meta.permission
    if (Array.isArray(requiredPermissions) && requiredPermissions.length > 0) {
      if (!canAny(requiredPermissions, user)) {
        if (to.path !== defaultDashboard) return defaultDashboard
        return
      }
    } else if (requiredPermission) {
      if (!can(requiredPermission, user)) {
        if (to.path !== defaultDashboard) return defaultDashboard
        return
      }
    } else if (to.meta.role && to.meta.role !== role) {
      // التحقق من الدور فقط للمسارات العامة التي لم تُحدد لها صلاحية دقيقة
      if (to.path !== defaultDashboard) {
        return defaultDashboard
      }
      return '/'
    }
  } else {
    // لو رايح لصفحة تسجيل الدخول وهو مسجل دخول بالفعل
    if (token && to.path === '/') {
      if (to.path !== defaultDashboard) {
        return defaultDashboard
      }
      return
    }
  }
})

export default router
