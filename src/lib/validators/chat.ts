/**
 * Chat validation schemas — shared by the conversation/message API routes
 * (server enforcement) and the composer (client-side limits) so they never
 * drift.
 */
import { z } from "zod";

export const MESSAGE_MAX_LENGTH = 1000;

/** Message body: 1–1000 chars after trimming. */
export const messageBodySchema = z
  .string({ message: "Message is required" })
  .trim()
  .min(1, "Message cannot be empty")
  .max(MESSAGE_MAX_LENGTH, `Message must be ${MESSAGE_MAX_LENGTH} characters or fewer`);

/** POST /api/conversations */
export const createConversationSchema = z.object({
  itemId: z.string().min(1, "itemId is required"),
  firstMessage: messageBodySchema.optional(),
});
export type CreateConversationInput = z.infer<typeof createConversationSchema>;

/** POST /api/conversations/:id/messages */
export const sendMessageSchema = z.object({
  body: messageBodySchema,
});
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
