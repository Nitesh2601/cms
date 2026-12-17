
import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

const getAuthConfig = () => {
  const token =
    typeof window !== "undefined"
      ? sessionStorage.getItem("authToken")
      : null;

  return {
    headers: token
      ? { Authorization: `Bearer ${token}` }
      : {},
  };
};

export const getSites = async () => {
  const { data } = await axios.get(
    `${API_URL}/api/sites`,
    getAuthConfig()
  );

  return data;
};

const postAnalytics = async (endpoint, payload) => {
  const { data } = await axios.post(
    `${API_URL}/api/analytics/${endpoint}`,
    payload,
    getAuthConfig()
  );

  // Temporary: inspect actual backend response structures.
  console.log(`${endpoint} API response:`, data);

  return data;
};

export const getFootfall = (payload) =>
  postAnalytics("footfall", payload);

export const getDwell = (payload) =>
  postAnalytics("dwell", payload);

export const getOccupancy = (payload) =>
  postAnalytics("occupancy", payload);

export const getDemographics = (payload) =>
  postAnalytics("demographics", payload);

export const getEntryExit = (payload) =>
postAnalytics("entry-exit", payload);
