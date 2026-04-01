import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";

function getEmailFromClerk(clerkUser) {
  return clerkUser?.primaryEmailAddress?.emailAddress || clerkUser?.emailAddresses?.[0]?.emailAddress || null;
}

function getNameFromClerk(clerkUser) {
  return clerkUser?.fullName || [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") || null;
}

export async function GET() {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });

  return NextResponse.json({ user });
}

export async function POST(request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const clerkUser = await currentUser();

  const email = getEmailFromClerk(clerkUser) || body.email || null;
  if (!email) {
    return NextResponse.json(
      { error: "Unable to determine email for authenticated user." },
      { status: 400 }
    );
  }

  const name = getNameFromClerk(clerkUser) || body.name || null;
  const imageUrl = clerkUser?.imageUrl || body.imageUrl || null;

  const user = await db.user.upsert({
    where: { clerkUserId: userId },
    update: {
      email,
      name,
      imageUrl,
    },
    create: {
      clerkUserId: userId,
      email,
      name,
      imageUrl,
    },
  });

  return NextResponse.json({ user }, { status: 201 });
}
