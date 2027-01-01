import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ sql: vi.fn(async () => []) }));

const sendNotification = vi.fn();
vi.mock("web-push", () => ({ setVapidDetails: vi.fn(), sendNotification: (...a: unknown[]) => sendNotification(...a) }));

const findMany = vi.fn();
const del = vi.fn<(...a: unknown[]) => Promise<object>>(async () => ({}));
const update = vi.fn<(...a: unknown[]) => Promise<object>>(async () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: { pushSubscription: { findMany: (...a: unknown[]) => findMany(...a), delete: (...a: unknown[]) => del(...a), update: (...a: unknown[]) => update(...a) } } }));

import { notifyAdmins, notifyUser } from "./push";

const sub = (n: number) => ({ id: `s${n}`, endpoint: `https://push/${n}`, p256dh: "k", auth: "a" });
const alert = { title: "Text · Jane", body: "x".repeat(300), url: "https://highlanderrei.com/admin/inbox/buyers", tag: "c1" };

function setEnv(on: boolean) {
  for (const k of ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"]) {
    if (on) process.env[k] = "v";
    else delete process.env[k];
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  setEnv(true);
});

describe("notifyAdmins", () => {
  it("does nothing without VAPID keys", async () => {
    setEnv(false);
    expect(await notifyAdmins(alert)).toEqual({ sent: 0, removed: 0 });
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("only looks up admins' devices", async () => {
    findMany.mockResolvedValue([]);
    await notifyAdmins(alert);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { adminUser: { role: "admin" } } }));
  });

  it("removes a gone device, keeps a failing one, counts the sent one", async () => {
    findMany.mockResolvedValue([sub(1), sub(2), sub(3)]);
    sendNotification
      .mockResolvedValueOnce({ statusCode: 201 })
      .mockRejectedValueOnce({ statusCode: 410 })
      .mockRejectedValueOnce({ statusCode: 500 });
    expect(await notifyAdmins(alert)).toEqual({ sent: 1, removed: 1 });
    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith({ where: { endpoint: "https://push/2" } });
  });

  it("sends title, body cut to 120, url, tag", async () => {
    findMany.mockResolvedValue([sub(1)]);
    sendNotification.mockResolvedValue({ statusCode: 201 });
    await notifyAdmins(alert);
    const payload = JSON.parse(sendNotification.mock.calls[0][1] as string);
    expect(payload).toEqual({ title: alert.title, body: "x".repeat(119) + "…", url: alert.url, tag: "c1" });
  });

  it("never throws when the lookup fails", async () => {
    findMany.mockRejectedValue(new Error("db down"));
    expect(await notifyAdmins(alert)).toEqual({ sent: 0, removed: 0 });
  });
});

describe("notifyUser", () => {
  it("only looks up that user's devices", async () => {
    findMany.mockResolvedValue([]);
    await notifyUser("u1", alert);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { adminUserId: "u1" } }));
  });
});
