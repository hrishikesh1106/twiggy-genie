"use client";
import { useEffect, useState } from "react";

const STAGES = [["PLACED", "Order placed"], ["ACCEPTED", "Restaurant accepted"], ["PREPARING", "Preparing your food"],
  ["OUT_FOR_DELIVERY", "Out for delivery"], ["DELIVERED", "Delivered"]];

export function OrderTracker({ id }: { id: number }) {
  const [status, setStatus] = useState("PLACED");

  useEffect(() => {
    const events = new EventSource(`/api/orders/${id}/stream`);
    events.onmessage = (e) => {
      const next = JSON.parse(e.data).status;
      setStatus(next);
      if (next === "DELIVERED" || next === "CANCELLED") events.close();
    };
    return () => events.close();
  }, [id]);

  const current = STAGES.findIndex(([key]) => key === status);
  return (
    <div aria-live="polite" className="w-72 rounded-2xl bg-white px-4 py-3 shadow-sm">
      <p className="mb-2 font-bold">Order #{id}</p>
      {status === "CANCELLED" ? <p className="text-red-600">Order cancelled</p> : (
        <ol className="flex flex-col gap-1.5 text-sm">
          {STAGES.map(([key, label], i) => (
            <li key={key} className={`flex items-center gap-2 ${i > current ? "text-gray-400" : ""}`}>
                            {i < current || status === "DELIVERED"
                ? <span aria-label="done" className="w-2.5 text-xs font-bold text-green-600">✓</span>
                : <span className={`h-2.5 w-2.5 rounded-full ${i === current ? "animate-pulse bg-orange-600" : "bg-gray-300"}`} />}
              <span className={i === current ? "font-semibold" : ""}>{label}</span>
            </li>
          ))}
                </ol>
      )}
      {status === "OUT_FOR_DELIVERY" && <p className="mt-2 font-semibold text-orange-600">Your food is on the way!</p>}
      {status === "DELIVERED" && <p className="mt-2 font-semibold text-green-700">Delivered. Enjoy your meal!</p>}
    </div>
  );
}
