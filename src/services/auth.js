import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export const loginUser = async (credentials) => {
  const response = await axios.post(
    `${API_URL}/api/auth/login`,
    {
      email: credentials.email,
      password: credentials.password,
    }
  );
   
  console.log("Full API response:", response);
  console.log("Response data:", response.data);
  return response.data;
};