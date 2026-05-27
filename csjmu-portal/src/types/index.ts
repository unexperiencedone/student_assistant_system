export type DashboardNavItem = {
  label: string;
  href: string;
  description?: string;
  icon: string;
};

export type MockTestQuestion = {
  question: string;
  options: string[];
  answer: string;
};

export type NotificationItem = {
  id: string;
  title: string;
  summary: string;
  createdAt: string;
  read: boolean;
};

export type AcademicEvent = {
  id: string;
  eventName: string;
  eventType: string;
  startDate: string;
  endDate?: string;
  description?: string;
};
