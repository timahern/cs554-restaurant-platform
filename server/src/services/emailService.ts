
import nodemailer from "nodemailer";
import User from "../models/User";

const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 1025),
      secure: process.env.SMTP_SECURE === "true",
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS,
            }
          : undefined,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    })
  : null;

export const sendWaitlistEmail = async (
  userId: string,
  subject: string,
  message: string
) => {
  if (!transporter) {
    return;
  }

  try {
    const user = await User.findById(userId).select(
      "email firstName"
    );

    if (!user) {
      return;
    }

    await transporter.sendMail({
      from:
        process.env.SMTP_FROM ||
        "notifications@restaurant-platform.example",
      to: user.email,
      subject,
      text: `Hi ${user.firstName},\n\n${message}\n\nThank you,\nRestaurant Platform`,
    });

    console.log("Waitlist email sent successfully");
  } catch (error) {
    console.error("Failed to send waitlist email:", error);
  }
};
