import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "./prisma";

export const PLAN_CREDITS = {
    pro: 15,
    starter: 5,
    free: 3,
};

const PLAN_RANK = {
    free: 0,
    starter: 1,
    pro: 2,
};

const shouldAllocateCredits = (dbUser, currentPlan) => {
    // Always allocate if plan changed.
    if (dbUser.currentPlan !== currentPlan) {
        return true;
    }

    // Allocate if never allocated before.
    if (!dbUser.creditsLastAllocatedAt) {
        return true;
    }

    // Allocate if it's a new calendar month since last allocation.
    const now = new Date();
    const last = new Date(dbUser.creditsLastAllocatedAt);
    const isNewMonth =
        now.getFullYear() > last.getFullYear() ||
        (now.getFullYear() === last.getFullYear() && now.getMonth() > last.getMonth());

    return isNewMonth;
};

const normalizePlan = (value) => {
    if (!value || typeof value !== "string") return null;
    const normalized = value.toLowerCase();
    return PLAN_CREDITS[normalized] ? normalized : null;
};

const pickHighestPlan = (...plans) => {
    return plans
        .map((plan) => normalizePlan(plan))
        .filter(Boolean)
        .sort((a, b) => PLAN_RANK[b] - PLAN_RANK[a])[0] || null;
};

const getClaimPlan = async () => {
    const { has } = await auth();
    if (typeof has !== "function") return null;

    try {
        if (has("pro") || has({ plan: "pro" }) || has({ permission: "pro" })) {
            return "pro";
        }
    } catch {}

    try {
        if (has("starter") || has({ plan: "starter" }) || has({ permission: "starter" })) {
            return "starter";
        }
    } catch {}

    return null;
};

const getCurrentPlan = async (clerkUser, dbUser, forcedPlan) => {
    const directPlan = normalizePlan(forcedPlan);
    if (directPlan) {
        return directPlan;
    }

    const dbPlan = normalizePlan(dbUser?.currentPlan);
    if (dbPlan) {
        return dbPlan;
    }

    const metadataPlan = normalizePlan(
        clerkUser?.publicMetadata?.plan || clerkUser?.unsafeMetadata?.plan
    );
    const claimPlan = await getClaimPlan();

    // For new users without a DB row, infer best available paid tier from identity claims.
    return pickHighestPlan(metadataPlan, claimPlan) || "free";
};

const getPrimaryEmail = (clerkUser) => {
    return (
        clerkUser?.primaryEmailAddress?.emailAddress ||
        clerkUser?.emailAddresses?.[0]?.emailAddress ||
        null
    );
};

const getDefaultCycleEnd = () => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d;
};

const resolveNextCycleDate = (dbUser) => {
    if (dbUser?.billingCycleEndsAt) {
        return new Date(dbUser.billingCycleEndsAt);
    }
    if (dbUser?.creditsLastAllocatedAt) {
        const next = new Date(dbUser.creditsLastAllocatedAt);
        next.setMonth(next.getMonth() + 1);
        return next;
    }
    return getDefaultCycleEnd();
};

const applyPlanToUser = async (clerkUserId, nextPlan, options = {}) => {
    const normalizedPlan = normalizePlan(nextPlan) || "free";
    const credits = PLAN_CREDITS[normalizedPlan] ?? PLAN_CREDITS.free;
    const billingCycleEndsAt = options.billingCycleEndsAt
        ? new Date(options.billingCycleEndsAt)
        : getDefaultCycleEnd();

    return db.user.update({
        where: { clerkUserId: clerkUserId },
        data: {
            currentPlan: normalizedPlan,
            credits,
            creditsLastAllocatedAt: new Date(),
            billingCycleEndsAt,
            razorpaySubscriptionId: options.razorpaySubscriptionId ?? undefined,
        },
    });
};

const schedulePlanForNextCycle = async (dbUser, nextPlan) => {
    const normalizedPlan = normalizePlan(nextPlan) || "free";
    return db.user.update({
        where: { clerkUserId: dbUser.clerkUserId },
        data: {
            scheduledPlan: normalizedPlan,
            scheduledPlanEffectiveAt: resolveNextCycleDate(dbUser),
        },
    });
};

export const setUserPlan = async (nextPlan, options = {}) => {
    try {
        const { userId } = await auth();
        if (!userId) return null;

        let loggedInUser = await db.user.findUnique({
            where: { clerkUserId: userId },
        });

        if (!loggedInUser) {
            const clerkUser = await currentUser();
            const email = getPrimaryEmail(clerkUser);
            if (!clerkUser || !email) return null;

            const name =
                clerkUser.fullName ||
                [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
                null;

            const normalizedPlan = normalizePlan(nextPlan) || "free";
            const credits = PLAN_CREDITS[normalizedPlan] ?? PLAN_CREDITS.free;

            loggedInUser = await db.user.create({
                data: {
                    clerkUserId: clerkUser.id,
                    email,
                    name,
                    imageUrl: clerkUser.imageUrl,
                    currentPlan: normalizedPlan,
                    credits,
                    creditsLastAllocatedAt: new Date(),
                    billingCycleEndsAt: getDefaultCycleEnd(),
                },
            });
        }

        if (options.scheduleNextCycle) {
            return schedulePlanForNextCycle(loggedInUser, nextPlan);
        }

        return applyPlanToUser(userId, nextPlan, options);
    } catch (error) {
        console.error("Error in setUserPlan:", error);
        return null;
    }
};

export const checkUser = async ({ forcedPlan } = {}) => {
    const clerkUser = await currentUser();
    if (!clerkUser) return null;

    try {
        const email = getPrimaryEmail(clerkUser);

        if (!email) {
            throw new Error("No email found on authenticated Clerk user.");
    }

        const name =
            clerkUser.fullName ||
            [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
            null;

        const loggedInUser = await db.user.findUnique({
            where: {
                clerkUserId: clerkUser.id,
            },
        });

        if (
            loggedInUser?.scheduledPlan &&
            loggedInUser?.scheduledPlanEffectiveAt &&
            new Date(loggedInUser.scheduledPlanEffectiveAt) <= new Date()
        ) {
            const switchedUser = await applyPlanToUser(
                clerkUser.id,
                loggedInUser.scheduledPlan,
                {
                    billingCycleEndsAt: resolveNextCycleDate(loggedInUser),
                    razorpaySubscriptionId: loggedInUser.razorpaySubscriptionId,
                }
            );
            return switchedUser;
        }

        const currentPlan = await getCurrentPlan(clerkUser, loggedInUser, forcedPlan);
        const credits = PLAN_CREDITS[currentPlan] ?? PLAN_CREDITS.free;

        if (loggedInUser) {
            if (shouldAllocateCredits(loggedInUser, currentPlan)) {
                return await db.user.update({
                    where: { clerkUserId: clerkUser.id },
                    data: {
                        credits,
                        currentPlan,
                        creditsLastAllocatedAt: new Date(),
                        email,
                        name,
                        imageUrl: clerkUser.imageUrl,
                    },
                });
            }

            // Keep profile fields fresh even when credits don't need re-allocation.
            const profileChanged =
                loggedInUser.email !== email ||
                loggedInUser.name !== name ||
                loggedInUser.imageUrl !== clerkUser.imageUrl;

            if (profileChanged) {
                return await db.user.update({
                    where: { clerkUserId: clerkUser.id },
                    data: {
                        email,
                        name,
                        imageUrl: clerkUser.imageUrl,
                    },
                });
            }

            return loggedInUser;
    }

        return await db.user.create({
            data: {
                clerkUserId: clerkUser.id,
                name,
                imageUrl: clerkUser.imageUrl,
                email,
                credits,
                currentPlan,
                creditsLastAllocatedAt: new Date(),
            },
        });
    } catch (error) {
        console.error("Error in checkUser:", error);
        return null;
    }
};