export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  ticketId: string | null;
  ticketCategory: string | null;
  classroomCode: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface UnreadCountResponse {
  unreadCount: number;
}
