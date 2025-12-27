import React, { useState, useEffect } from "react";
import { supabase } from "./supabase"; // ✅ Keep this import

const buildContactAdminLink = (username) => {
  const msg = `Upgrade VIP: ${username} Here is the screenshot of payment.`;
  return `https://wa.me/message/PZ7B4VTKWDB3M1?text=${encodeURIComponent(msg)}`;
};

const buildTelegramLink = (username) => {
  const msg = `Upgrade VIP: ${username} Here is the screenshot of payment.`;
  return `https://t.me/TheeL3G3ND?text=${encodeURIComponent(msg)}`;
};

export default function App() {
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [freeTips, setFreeTips] = useState([]);
  const [vipTips, setVipTips] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [status, setStatus] = useState("BetSmart Connected ✅");
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [vipPasswordInput, setVipPasswordInput] = useState("");
  const [isVip, setIsVip] = useState(false);
  const [vipExpiry, setVipExpiry] = useState(null);
  const [vipTimeLeft, setVipTimeLeft] = useState(null);

  useEffect(() => {
    const savedUsername = localStorage.getItem("betsmart_username");
    const savedPhone = localStorage.getItem("betsmart_phone");
    if (savedUsername) setUsername(savedUsername);
    if (savedPhone) setPhone(savedPhone);
    if (savedUsername) checkVipStatus(savedUsername);
    fetchTips();
  }, []);

  useEffect(() => {
    if (!vipExpiry) return setVipTimeLeft(null);
    const interval = setInterval(() => {
      const now = new Date();
      const diff = vipExpiry - now;
      if (diff <= 0) {
        clearInterval(interval);
        setIsVip(false);
        setVipExpiry(null);
        setVipTimeLeft(null);
      } else {
        const hours = Math.floor(diff / 1000 / 60 / 60);
        const minutes = Math.floor((diff / 1000 / 60) % 60);
        const seconds = Math.floor((diff / 1000) % 60);
        setVipTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [vipExpiry]);

  const fetchTips = async () => {
    try {
      const { data: freeData } = await supabase.from("tips").select("*").eq("type", "free");
      const { data: vipData } = await supabase.from("tips").select("*").eq("type", "vip");
      setFreeTips(freeData || []);
      setVipTips(vipData || []);
    } catch (err) {
      console.error(err);
    }
  };

  const checkVipStatus = async (user) => {
    if (!user) return;
    try {
      const { data } = await supabase.from("vip_users").select("*").eq("username", user.toLowerCase()).single();
      if (!data) return setIsVip(false);
      const now = new Date();
      const expires = data.vip_expires_at ? new Date(data.vip_expires_at) : null;
      if (data.is_vip && (!expires || expires > now)) {
        setIsVip(true);
        setVipExpiry(expires);
      } else {
        setIsVip(false);
        setVipExpiry(null);
      }
    } catch {
      setIsVip(false);
      setVipExpiry(null);
    }
  };

  // Admin Tip Functions
  const handleAddTip = async (type) => {
    const match = prompt("Enter match name:");
    const tip = prompt("Enter tip:");
    const prediction = prompt("Enter prediction:");
    if (!match || !tip || !prediction) return;

    try {
      const { data, error } = await supabase.from("tips").insert([{ type, match, tip, prediction }]);
      if (error) throw error;
      if (data && data.length > 0) {
        type === "vip" ? setVipTips(prev => [...prev, data[0]]) : setFreeTips(prev => [...prev, data[0]]);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleEditTip = async (type, id) => {
    const currentTip = (type === "vip" ? vipTips : freeTips).find(t => t.id === id);
    if (!currentTip) return;
    const match = prompt("Edit match name:", currentTip.match);
    const tip = prompt("Edit tip:", currentTip.tip);
    const prediction = prompt("Edit prediction:", currentTip.prediction);
    if (!match || !tip || !prediction) return;

    try {
      const { data, error } = await supabase.from("tips").update({ match, tip, prediction }).eq("id", id);
      if (error) throw error;
      if (data && data.length > 0) {
        type === "vip"
          ? setVipTips(prev => prev.map(t => t.id === id ? data[0] : t))
          : setFreeTips(prev => prev.map(t => t.id === id ? data[0] : t));
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteTip = async (type, id) => {
    try {
      const { error } = await supabase.from("tips").delete().eq("id", id);
      if (error) throw error;
      type === "vip" ? setVipTips(prev => prev.filter(t => t.id !== id)) : setFreeTips(prev => prev.filter(t => t.id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  // Admin VIP Functions
  const handleGrantVip = async () => {
    const user = prompt("Enter username to grant VIP:");
    if (!user) return;
    const days = prompt("VIP duration in days (leave empty for unlimited):");
    let expires = null;
    if (days) {
      const now = new Date();
      now.setDate(now.getDate() + parseInt(days));
      expires = now.toISOString();
    }

    try {
      const { error } = await supabase.from("vip_users")
        .upsert({ username: user.toLowerCase(), is_vip: true, vip_expires_at: expires }, { onConflict: "username" });
      if (error) throw error;
      if (user.toLowerCase() === username.toLowerCase()) {
        setIsVip(true);
        setVipExpiry(expires ? new Date(expires) : null);
      }
      alert(`VIP granted for ${user}${expires ? `, expires: ${new Date(expires).toLocaleString()}` : ", no expiry"}`);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRevokeVip = async () => {
    const user = prompt("Enter username to revoke VIP:");
    if (!user) return;

    try {
      const { error } = await supabase.from("vip_users")
        .upsert({ username: user.toLowerCase(), is_vip: false, vip_expires_at: null }, { onConflict: "username" });
      if (error) throw error;
      if (user.toLowerCase() === username.toLowerCase()) {
        setIsVip(false);
        setVipExpiry(null);
        setVipTimeLeft(null);
      }
      alert(`VIP revoked for ${user}`);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAdminLogin = () => {
    if (adminPassword === "secure123") setIsAdmin(true);
    else alert("Wrong password!");
  };

  // Payment
  const handlePayPremium = async () => {
    if (!phone) return alert("Enter your phone number first!");
    try {
      const res = await fetch("https://gamezone-indol.vercel.app/api/mpesa/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: phone })
      });

      const data = await res.json();
      alert("STK Push sent! Check your phone to complete payment.");

      // Poll Supabase for VIP
      const interval = setInterval(async () => {
        try {
          const { data: vipData } = await supabase.from("vip_users").select("*").eq("phone_number", phone).single();
          if (vipData?.is_vip) {
            setIsVip(true);
            setVipExpiry(vipData.vip_expires_at ? new Date(vipData.vip_expires_at) : null);
            clearInterval(interval);
            alert("VIP unlocked!");
          }
        } catch {}
      }, 5000);

    } catch (err) {
      alert("Error sending STK Push: " + err.message);
    }
  };

  const handleVipPassword = () => {
    if (vipPasswordInput === "vipaccess" || isVip) {
      setIsVip(true);
      setVipPasswordInput("");
    } else alert("Incorrect VIP password");
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-100 to-yellow-50 p-4 text-lg">
      <h1 className="text-4xl font-bold text-center mb-4">BetSmart ⚽</h1>
      <p className="text-center mb-6 text-lg">{status}</p>

      {/* Username & Phone */}
      <div className="max-w-md mx-auto mb-6 p-4 bg-white rounded-xl shadow space-y-3">
        <input
          type="text"
          placeholder="Enter username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full p-3 border rounded text-lg"
        />
        <button
          onClick={() => {
            if (!username) return alert("Enter a username");
            const lower = username.toLowerCase();
            localStorage.setItem("betsmart_username", lower);
            setUsername(lower);
            checkVipStatus(lower);
          }}
          className="w-full bg-blue-500 text-white py-2 rounded text-lg font-semibold"
        >
          Set Username
        </button>
        <input
          type="text"
          placeholder="Enter phone number (2547xxxxxxx)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full p-3 border rounded text-lg"
        />
        <button
          onClick={() => {
            if (!phone) return alert("Enter phone number");
            localStorage.setItem("betsmart_phone", phone);
            alert("Phone number saved!");
          }}
          className="w-full bg-green-500 text-white py-2 rounded text-lg font-semibold"
        >
          Save Phone
        </button>

        {/* Premium Odds Payment */}
        <div className="mt-4 p-4 bg-purple-50 rounded-xl shadow text-center">
          <h2 className="text-xl font-bold mb-2">Get Today's Premium Odds</h2>
          <p className="text-md text-gray-700 mb-2">Cost: 10 Ksh via M-Pesa</p>
          <button
            onClick={handlePayPremium}
            className="w-full bg-purple-500 text-white py-3 rounded text-lg font-semibold"
          >
            Pay 10 Ksh
          </button>
        </div>
      </div>

      {/* Admin Login */}
      {!isAdmin && (
        <div className="text-center mb-6 max-w-md mx-auto">
          <input
            type="password"
            placeholder="Admin Password"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
            className="p-3 border rounded w-full mb-2 text-lg"
          />
          <button
            onClick={handleAdminLogin}
            className="w-full bg-blue-500 text-white py-2 rounded text-lg font-semibold"
          >
            Login
          </button>
        </div>
      )}

      {/* Search */}
      <input
        placeholder="Search..."
        className="w-full max-w-md mx-auto block p-3 border rounded mb-6 text-lg"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      {/* Free Tips */}
      <h2 className="text-2xl font-bold mb-3">Free Tips</h2>
      {freeTips.filter(t => t.match.toLowerCase().includes(searchTerm.toLowerCase())).map(t => (
        <div key={t.id} className="bg-green-200 p-4 rounded mb-3 shadow flex justify-between items-center">
          <span>{t.match} — {t.tip} — {t.prediction}</span>
          {isAdmin && <div className="flex gap-2">
            <button onClick={() => handleEditTip("free", t.id)} className="bg-blue-500 text-white px-2 py-1 rounded">Edit</button>
            <button onClick={() => handleDeleteTip("free", t.id)} className="bg-red-500 text-white px-2 py-1 rounded">Delete</button>
          </div>}
        </div>
      ))}

      {/* VIP Tips */}
      <h2 className="text-2xl font-bold mt-6 mb-3">VIP Tips</h2>
      {!isVip ? (
        <div className="bg-yellow-50 p-6 rounded-xl shadow mb-6 max-w-md mx-auto text-center">
          <input
            placeholder="VIP Password"
            value={vipPasswordInput}
            onChange={(e) => setVipPasswordInput(e.target.value)}
            className="p-3 border rounded mb-2 w-full"
          />
          <button
            onClick={handleVipPassword}
            className="w-full bg-purple-500 text-white py-2 rounded font-semibold mb-2"
          >
            Enter VIP
          </button>

          {/* Contact Admin Button */}
          <a
            href={buildContactAdminLink(username)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full block bg-green-500 text-white py-2 rounded font-semibold mt-2"
          >
            Contact Admin for VIP via WhatsApp
          </a>

          <a
            href={buildTelegramLink(username)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full block bg-blue-500 text-white py-2 rounded font-semibold mt-2"
          >
            Contact Admin for VIP via Telegram
          </a>

          <p className="mt-2 text-gray-700 text-sm">
            Send payment screenshot and your username via WhatsApp or Telegram.
          </p>

          <p className="mt-1 text-gray-700 text-sm">
            OR Pay via M-Pesa above
          </p>
        </div>
      ) : (
        vipTips.filter(t => t.match.toLowerCase().includes(searchTerm.toLowerCase())).map(t => (
          <div key={t.id} className="bg-yellow-200 p-4 rounded mb-3 shadow flex justify-between items-center">
            <span>{t.match} — {t.tip} — {t.prediction}</span>
            {isAdmin && <div className="flex gap-2">
              <button onClick={() => handleEditTip("vip", t.id)} className="bg-blue-500 text-white px-2 py-1 rounded">Edit</button>
              <button onClick={() => handleDeleteTip("vip", t.id)} className="bg-red-500 text-white px-2 py-1 rounded">Delete</button>
            </div>}
          </div>
        ))
      )}

      {isAdmin && (
        <div className="mt-6 text-center">
          <button onClick={() => handleAddTip("free")} className="bg-green-500 text-white px-4 py-2 rounded mr-2">Add Free Tip</button>
          <button onClick={() => handleAddTip("vip")} className="bg-yellow-500 text-white px-4 py-2 rounded">Add VIP Tip</button>
          <div className="mt-2 flex justify-center gap-2">
            <button onClick={handleGrantVip} className="bg-purple-500 text-white px-4 py-2 rounded">Grant VIP</button>
            <button onClick={handleRevokeVip} className="bg-red-500 text-white px-4 py-2 rounded">Revoke VIP</button>
          </div>
        </div>
      )}
    </div>
  );
}
