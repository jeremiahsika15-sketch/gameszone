import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import { createClient } from "@supabase/supabase-js";
import fetch from "node-fetch";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Supabase client
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

app.use(cors());
app.use(bodyParser.json());

// MPESA Payment API
app.post("/api/mpesa/pay", async (req, res) => {
  const { phoneNumber } = req.body;

  if (!phoneNumber) return res.status(400).json({ error: "Phone number required" });

  try {
    // 1️⃣ Get Access Token
    const auth = Buffer.from(
      `${process.env.DARJA_CONSUMER_KEY}:${process.env.DARJA_CONSUMER_SECRET}`
    ).toString("base64");

    const tokenRes = await fetch(
      "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
      { headers: { Authorization: `Basic ${auth}` } }
    );

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;

    // 2️⃣ Build STK Push
    const timestamp = new Date().toISOString().replace(/[-T:\.Z]/g, "").slice(0, 14);
    const password = Buffer.from(process.env.MPESA_SHORTCODE + process.env.MPESA_PASSKEY + timestamp).toString("base64");

    const stkRes = await fetch("https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        BusinessShortCode: process.env.MPESA_SHORTCODE,
        Password: password,
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: 10, // ✅ Ksh 10
        PartyA: phoneNumber,
        PartyB: process.env.MPESA_SHORTCODE,
        PhoneNumber: phoneNumber,
        CallBackURL: process.env.CALLBACK_URL,
        AccountReference: "BetSmart VIP",
        TransactionDesc: "VIP Access Payment"
      })
    });

    const stkData = await stkRes.json();
    return res.status(200).json(stkData);
  } catch (err) {
    console.error("STK Error:", err);
    return res.status(500).json({ error: err.message });
  }
});

// MPESA Callback API
app.post("/api/mpesa/callback", async (req, res) => {
  try {
    const callback = req.body;
    console.log("MPESA CALLBACK:", JSON.stringify(callback));

    const stkCallback = callback?.Body?.stkCallback;
    if (!stkCallback) return res.status(200).json({ message: "No callback data" });

    if (stkCallback.ResultCode === 0) {
      const metadata = stkCallback.CallbackMetadata.Item;
      const phone = metadata.find(i => i.Name === "PhoneNumber")?.Value;

      if (phone) {
        // Grant VIP for 1 day (example)
        const expires = new Date();
        expires.setDate(expires.getDate() + 1);

        await supabase.from("vip_users").upsert({
          phone_number: phone.toString(),
          is_vip: true,
          vip_expires_at: expires.toISOString()
        });
      }
    }

    return res.status(200).json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (err) {
    console.error("Callback error:", err);
    return res.status(200).json({ ResultCode: 0 });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
