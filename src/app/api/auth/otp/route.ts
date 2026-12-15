import { NextResponse } from "next/server";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    const codeHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.otpToken.create({
      data: {
        userId: user.id,
        codeHash,
        expiresAt,
      },
    });

    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey) {
      const resend = new Resend(resendApiKey);
      const from = process.env.RESEND_FROM_EMAIL || "PHS Billing <no-reply@phs.lk>";
      await resend.emails.send({
        from,
        to: user.email,
        subject: "Your PHS Billing verification code",
        text: `Your 6-digit verification code is: ${otp}\n\nThis code expires in 10 minutes.`,
      });
    } else if (process.env.NODE_ENV !== "production") {
      console.info(`[DEV OTP] ${user.email}: ${otp}`);
    } else {
      return NextResponse.json(
        { error: "Email service is not configured." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("OTP request error:", error);
    return NextResponse.json(
      { error: "Unable to process login request." },
      { status: 500 }
    );
  }
}
