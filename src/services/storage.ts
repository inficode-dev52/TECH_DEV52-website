import { getStorage, ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { getFirebaseApp } from "../lib/firebase";
import { SUPPORT_ATTACHMENTS_ENABLED } from "../lib/config";
import { validateAttachment } from "../lib/validation";
import type { User } from "firebase/auth";

export async function uploadTicketAttachment(
  user: User,
  ticketId: string,
  file: File
): Promise<{ ok: boolean; path?: string; downloadUrl?: string; message?: string }> {
  if (!SUPPORT_ATTACHMENTS_ENABLED) {
    return { ok: false, message: "Screenshot attachments are not enabled yet. Please describe the issue in text." };
  }
  const validationError = validateAttachment({ type: file.type, size: file.size, name: file.name });
  if (validationError) return { ok: false, message: validationError };

  const safeName = file.name.replace(/\s+/g, "_").replace(/[^A-Za-z0-9._-]/g, "");
  const path = `ticket-attachments/${user.uid}/${ticketId}/${Date.now()}_${safeName}`;
  try {
    const storage = getStorage(getFirebaseApp());
    const objectRef = storageRef(storage, path);
    await uploadBytes(objectRef, file, { contentType: file.type });
    const downloadUrl = await getDownloadURL(objectRef);
    return { ok: true, path, downloadUrl };
  } catch {
    return { ok: false, message: "Upload failed. Check your connection and try again." };
  }
}

export async function deleteTicketAttachment(path: string): Promise<void> {
  const storage = getStorage(getFirebaseApp());
  await deleteObject(storageRef(storage, path)).catch(() => undefined);
}
