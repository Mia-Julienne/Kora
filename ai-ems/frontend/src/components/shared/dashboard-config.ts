export interface NavLink {
  label: string;
  href: string;
}

export interface NavGroup {
  label: string;
  icon: string;
  href?: string;
  links?: NavLink[];
}

export const navByRole: Record<string, NavGroup[]> = {
  admin: [
    { label: 'Dashboard', href: '/admin', icon: 'LayoutDashboard' },
    { label: 'Users', href: '/admin/users', icon: 'Users' },
    { label: 'Exams', href: '/admin/exams', icon: 'BookOpen' },
    { label: 'Class Assignment', href: '/admin/classes', icon: 'Library' },
    { label: 'Students Results', href: '/admin/results', icon: 'BarChart2' },
    { label: 'Logs', href: '/admin/logs', icon: 'FileText' },
    {
      label: 'Account',
      icon: 'UserCog',
      links: [
        { label: 'Account Details', href: '/admin/profile' },
        { label: 'Settings', href: '/admin/settings' },
      ],
    },
  ],
  teacher: [
    { label: 'Dashboard', href: '/teacher', icon: 'LayoutDashboard' },
    {
      label: 'Exams',
      icon: 'FileText',
      links: [
        { label: 'My Exams', href: '/teacher/exams' },
        { label: 'Grade Queue', href: '/teacher/grading' },
      ],
    },
    {
      label: 'Students',
      icon: 'Users',
      links: [
        { label: 'Class List', href: '/teacher' },
        { label: 'Performance', href: '/teacher' },
      ],
    },
    {
      label: 'Reports',
      icon: 'BarChart2',
      links: [{ label: 'Class Reports', href: '/teacher/reports' }],
    },
    {
      label: 'Profile',
      icon: 'UserCog',
      links: [
        { label: 'Account Details', href: '/teacher/profile' },
        { label: 'Settings', href: '/teacher/settings' },
      ],
    },
  ],
  student: [
    { label: 'My Exams', href: '/student', icon: 'LayoutDashboard' },
    {
      label: 'Examinations',
      icon: 'BookOpen',
      links: [
        { label: 'Assigned Exams', href: '/student' },
        { label: 'Results', href: '/student' },
      ],
    },
    {
      label: 'Support',
      icon: 'BellRing',
      links: [
        { label: 'Announcements', href: '/student' },
        { label: 'Settings', href: '/student' },
      ],
    },
    {
      label: 'Account',
      icon: 'Settings',
      links: [
        { label: 'Profile', href: '/student/profile' },
        { label: 'Settings', href: '/student/settings' },
      ],
    },
  ],
};
