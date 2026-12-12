export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 2) return "Please enter your full name.";
  if (trimmed.length > 80) return "Name must be 80 characters or fewer.";
  return null;
}

export interface PasswordCheck {
  ok: boolean;
  problems: string[];
}

export function validatePassword(password: string): PasswordCheck {
  const problems: string[] = [];
  if (password.length < 10) problems.push("at least 10 characters");
  if (!/[A-Za-z]/.test(password)) problems.push("a letter");
  if (!/[0-9]/.test(password)) problems.push("a number");
  return { ok: problems.length === 0, problems };
}

export function validateTicketSubject(subject: string): string | null {
  const trimmed = subject.trim();
  if (trimmed.length < 5) return "Subject must be at least 5 characters.";
  if (trimmed.length > 140) return "Subject must be 140 characters or fewer.";
  return null;
}

export function validateTicketDescription(description: string): string | null {
  const trimmed = description.trim();
  if (trimmed.length < 20) return "Please describe the issue in at least 20 characters.";
  if (trimmed.length > 5000) return "Description must be 5000 characters or fewer.";
  return null;
}

export function containsSecretLike(text: string): boolean {
  const lowered = text.toLowerCase();
  const patterns = [
    /password\s*[:=]/,
    /otp\s*[:=]/,
    /one[-\s]?time\s*(code|password)/,
    /\b(token|bearer)\b\s*[:=]/,
    /aiza[0-9a-z_-]{10,}/,
    /-----begin [a-z ]*private key-----/
  ];
  return patterns.some((p) => p.test(lowered));
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, maxLength);
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export const ALLOWED_ATTACHMENT_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function validateAttachment(file: { type: string; size: number; name: string }): string | null {
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
    return "Only PNG, JPEG or WebP screenshots are allowed.";
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return "Files must be 5 MB or smaller.";
  }
  if (!/^[A-Za-z0-9._-]+$/.test(file.name.replace(/\s+/g, "_"))) {
    return "File name contains unsupported characters.";
  }
  return null;
}
