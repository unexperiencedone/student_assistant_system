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

export type Source = {
  doc_id: string;
  title: string;
  doc_type: string;
  file_url: string;
  snippet: string;
};

export type Conversation = {
  id: string;
  roll_number: string;
  title: string;
  created_at: string;
  updated_at: string;
};

export type ChatMessageType = {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  sources?: Source[];
  created_at: string;
};
