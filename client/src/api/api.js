// api.js
import axios from "axios";
import { withServerWakeup } from "./serverWakeup";

const API_URL = import.meta.env.VITE_BASE_API_URL;

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // ensures cookies are sent/received
});

api.defaults.adapter = withServerWakeup(axios.getAdapter(api.defaults.adapter));

export default api;
