import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ApiError, type ManagedFeedback } from "@/lib/api/contracts";
import type { FeedbackPhotoKind } from "@/lib/feedback";
import { feedbackNote } from "./activity";
import { PAGE_SIZE, pageAt, snapshot } from "./admin-read-service";
import type { RentalServices } from "./services";
import { audit, mutation, requireVersion } from "./unit-of-work";

type FeedbackOperation = Extract<
  keyof RentalServices,
  `admin.feedback.${string}`
>;
/** Never the bytes: a list of twenty would read up to 200 photos. */
const photos = {
  select: { id: true, kind: true },
  orderBy: [{ position: "asc" }, { id: "asc" }],
} satisfies Prisma.Feedback$photosArgs;
const photoKind = (kind: string): FeedbackPhotoKind =>
  kind === "chat" ? "chat" : "outfit";

/** The code may be live before its migration. Ask outside the failed transaction. */
export const isFeedbackMissing = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2021";
export async function withFeedbackTable<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (isFeedbackMissing(error))
      throw new ApiError(
        "POLICY_REQUIRED",
        "Chưa dùng được phần feedback vì database chưa cập nhật.",
        {},
        503,
      );
    throw error;
  }
}

/** For customers: pictures only, newest customer first. */
export async function publishedFeedback(db: PrismaClient) {
  try {
    return (
      await db.feedback.findMany({
        where: { visibility: "published" },
        select: { id: true, photos },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      })
    ).map(({ id, photos }) => ({
      id,
      photos: photos.map((photo) => ({
        id: photo.id,
        kind: photoKind(photo.kind),
      })),
    }));
  } catch (error) {
    if (isFeedbackMissing(error)) return [];
    throw error;
  }
}

export function feedbackServices(
  db: PrismaClient,
): Pick<RentalServices, FeedbackOperation> {
  return {
    "admin.feedback.list": ({ page: requested }) =>
      withFeedbackTable(() =>
        db.$transaction(async (tx) => {
          const total = await tx.feedback.count();
          const { skip, ...position } = pageAt(requested, total);
          const records = await tx.feedback.findMany({
            select: {
              id: true,
              label: true,
              visibility: true,
              version: true,
              createdAt: true,
              photos,
            },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: PAGE_SIZE,
            skip,
          });
          return {
            items: records.map(
              (record): ManagedFeedback => ({
                ...record,
                createdAt: record.createdAt.toISOString(),
                photos: record.photos.map(({ id, kind }) => ({
                  id,
                  kind: photoKind(kind),
                })),
              }),
            ),
            total,
            ...position,
          };
        }, snapshot),
      ),
    "admin.feedback.save": (input, ctx) =>
      withFeedbackTable(() =>
        mutation(db, "admin.feedback.save", input, ctx, async (tx, actor) => {
          const {
            id,
            version,
            label,
            visibility,
            photos: given,
          } = input.feedback;
          const existing = id
            ? await tx.feedback.findUnique({
                where: { id },
                include: { photos },
              })
            : null;
          if (id && !existing)
            throw new ApiError("NOT_FOUND", "Feedback này đã bị xóa.");
          requireVersion(existing, version);
          const ids = given.map((photo) => photo.id);
          // New uploads, or its own: never a photo of another feedback.
          const usable = await tx.feedbackPhoto.count({
            where: {
              id: { in: ids },
              OR: [
                { feedbackId: null },
                ...(existing ? [{ feedbackId: existing.id }] : []),
              ],
            },
          });
          if (usable !== ids.length)
            throw new ApiError(
              "VALIDATION",
              "Có ảnh không còn dùng được. Bỏ ảnh bị lỗi rồi tải lại.",
            );
          const saved = existing
            ? await tx.feedback.update({
                where: { id: existing.id, version },
                data: { label, visibility, version: { increment: 1 } },
                select: { id: true, version: true },
              })
            : await tx.feedback.create({
                data: { label, visibility },
                select: { id: true, version: true },
              });
          await tx.feedbackPhoto.deleteMany({
            where: { feedbackId: saved.id, id: { notIn: ids } },
          });
          for (const [position, photo] of given.entries())
            await tx.feedbackPhoto.update({
              where: { id: photo.id },
              data: { feedbackId: saved.id, kind: photo.kind, position },
              select: { id: true },
            });
          await audit(
            tx,
            actor,
            "feedback",
            saved.id,
            existing ? "Feedback saved" : "Feedback added",
            feedbackNote(existing, input.feedback),
          );
          return saved;
        }),
      ),
    "admin.feedback.remove": (input, ctx) =>
      withFeedbackTable(() =>
        mutation(db, "admin.feedback.remove", input, ctx, async (tx, actor) => {
          const record = await tx.feedback.findUnique({
            where: { id: input.id },
            include: { photos },
          });
          if (!record)
            throw new ApiError("NOT_FOUND", "Feedback này đã bị xóa.");
          requireVersion(record, input.version);
          await tx.feedback.delete({
            where: { id: record.id, version: input.version },
          });
          await audit(
            tx,
            actor,
            "feedback",
            record.id,
            "Feedback removed",
            feedbackNote(record, record),
          );
        }),
      ),
  };
}
