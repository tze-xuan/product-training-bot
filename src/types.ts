export type ChatRole = "user" | "assistant";

export interface ChatAttachment {
  fileName: string;
  mimeType: string;
  contentBase64: string;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  attachment?: ChatAttachment;
}
