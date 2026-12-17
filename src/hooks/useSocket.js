
"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export function useSocket(siteId, timeZone = "Asia/Kolkata") {
  const [liveOccupancy, setLiveOccupancy] = useState(null);
  const [liveOccupancyHistory, setLiveOccupancyHistory] = useState([]);
  const [liveDemographicsHistory, setLiveDemographicsHistory] = useState([]);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    if (!siteId) return;

    const token = sessionStorage.getItem("authToken");

    if (!token) return;

    setLiveOccupancy(null);
    setLiveOccupancyHistory([]);
    setLiveDemographicsHistory([]);
    setAlerts([]);

    const socket = io(SOCKET_URL, {
      transports: ["websocket"],
      auth: {
        token,
      },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socket.on("connect", () => {
      console.log("Socket connected:", socket.id);
    });

    socket.on("connect_error", (error) => {
      console.error("Socket connection error:", error.message);
    });

    socket.on("disconnect", (reason) => {
      console.warn("Socket disconnected:", reason);
    });

    socket.io.on("reconnect", (attempt) => {
      console.log("Socket reconnected after attempts:", attempt);
    });

    socket.on("live_occupancy", (data) => {
      if (data.siteId !== siteId) return;

      const timestamp = Number(data.ts || Date.now());

      const hour = new Date(timestamp).toLocaleTimeString(
        "en-GB",
        {
          timeZone,
          hour: "2-digit",
          minute: "2-digit",
        }
      );

      const occupancy = Number(data.siteOccupancy);

      setLiveOccupancy(
        Number.isFinite(occupancy) ? occupancy : null
      );

      if (Number.isFinite(occupancy)) {
        setLiveOccupancyHistory((previous) => [
          ...previous,
          {
            utc: timestamp,
            hour,
            occupancy,
          },
        ].slice(-200));
      }

      const male = Number(data.genderCount?.male);
      const female = Number(data.genderCount?.female);

      if (
        Number.isFinite(male) &&
        Number.isFinite(female)
      ) {
        setLiveDemographicsHistory((previous) => [
          ...previous,
          {
            utc: timestamp,
            hour,
            male,
            female,
          },
        ].slice(-200));
      }
    });

    socket.on("alert", (data) => {
      if (data.siteId === siteId) {
        setAlerts((previous) => [data, ...previous]);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [siteId, timeZone]);

  return {
    liveOccupancy,
    liveOccupancyHistory,
    liveDemographicsHistory,
    alerts,
  };
}
