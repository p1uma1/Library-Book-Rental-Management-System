import nodemailer from "nodemailer";
import { FORMAT_LABELS } from "../constants/bookConstants.js";

let cachedTransporter = null;

function createTransporter() {
    if (process.env.SMTP_HOST) {
        const port = Number(process.env.SMTP_PORT) || 587;
        const secure =
            process.env.SMTP_SECURE === "true" || port === 465;

        const transportConfig = {
            host: process.env.SMTP_HOST,
            port,
            secure
        };

        if (process.env.SMTP_USER) {
            transportConfig.auth = {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS || ""
            };
        }

        return nodemailer.createTransport(transportConfig);
    }

    // Development fallback: produces a structured JSON email payload without external SMTP
    return nodemailer.createTransport({ jsonTransport: true });
}

function getTransporter() {
    if (!cachedTransporter) {
        cachedTransporter = createTransporter();
    }
    return cachedTransporter;
}

function formatDate(date) {
    return new Date(date).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
    });
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function buildOrderConfirmationEmail(order) {
    const orderId = order._id.toString();
    const orderDateText = formatDate(order.orderDate);
    const dueDateText = formatDate(order.dueDate);

    const textLines = [
        `Hello ${order.userName},`,
        "",
        "Thank you for your rental! Your order has been confirmed.",
        "",
        `Order ID: ${orderId}`,
        `Order Date: ${orderDateText}`,
        `Due Date: ${dueDateText}`,
        "",
        "Rented Books:",
        ...order.items.map((item) => {
            const label = FORMAT_LABELS[item.format] || item.format;
            const lineFee = (item.quantity * item.feePerCopy).toFixed(2);
            return `- ${item.title} by ${item.author} (${label}) x${item.quantity} — $${lineFee}`;
        }),
        "",
        `Total Copies: ${order.totalCopies}`,
        `Total Rental Fee: $${Number(order.totalFee).toFixed(2)}`,
        "",
        "Please return physical copies by the due date."
    ];

    const htmlRows = order.items
        .map((item) => {
            const label = FORMAT_LABELS[item.format] || item.format;
            const lineFee = (item.quantity * item.feePerCopy).toFixed(2);
            return `
                <tr>
                    <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">
                        <strong>${escapeHtml(item.title)}</strong><br />
                        <span style="color: #6b7280; font-size: 13px;">${escapeHtml(item.author)}</span>
                    </td>
                    <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${escapeHtml(label)}</td>
                    <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.quantity}</td>
                    <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${lineFee}</td>
                </tr>
            `;
        })
        .join("");

    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #111827;">
            <h2 style="margin-bottom: 8px;">Library Rental Confirmation</h2>
            <p>Hello ${escapeHtml(order.userName)},</p>
            <p>Your book rental order has been confirmed.</p>
            <p style="font-size: 14px; color: #374151;">
                <strong>Order ID:</strong> ${escapeHtml(orderId)}<br />
                <strong>Order Date:</strong> ${escapeHtml(orderDateText)}<br />
                <strong>Due Date:</strong> ${escapeHtml(dueDateText)}
            </p>
            <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
                <thead>
                    <tr style="background-color: #f9fafb;">
                        <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e7eb;">Book</th>
                        <th style="padding: 8px; text-align: left; border-bottom: 2px solid #e5e7eb;">Format</th>
                        <th style="padding: 8px; text-align: center; border-bottom: 2px solid #e5e7eb;">Qty</th>
                        <th style="padding: 8px; text-align: right; border-bottom: 2px solid #e5e7eb;">Fee</th>
                    </tr>
                </thead>
                <tbody>
                    ${htmlRows}
                </tbody>
            </table>
            <p style="font-size: 15px;">
                <strong>Total Copies:</strong> ${order.totalCopies}<br />
                <strong>Total Rental Fee:</strong> $${Number(order.totalFee).toFixed(2)}
            </p>
            <p style="font-size: 13px; color: #6b7280;">
                Please return physical copies by ${escapeHtml(dueDateText)}.
            </p>
        </div>
    `;

    return {
        from:
            process.env.SMTP_FROM ||
            '"Library Book Rental" <no-reply@library.local>',
        to: order.userEmail,
        subject: `Rental Confirmation — Order ${orderId}`,
        text: textLines.join("\n"),
        html
    };
}

export async function sendOrderConfirmation(order) {
    const transporter = getTransporter();
    const mailOptions = buildOrderConfirmationEmail(order);
    const info = await transporter.sendMail(mailOptions);

    if (!process.env.SMTP_HOST) {
        console.log(
            `[Email Fallback] Confirmation prepared for ${order.userEmail} (Order ${order._id.toString()})`
        );
    }

    return info;
}
