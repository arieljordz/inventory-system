import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { UserRoleEnum } from "../enums/enums.js";
import {
  apiKeyMatches,
  getBearerToken,
  isApiKeyRequestAllowed,
} from "../utils/apiKeyAuth.js";

// Service access for the read-only MCP server: `Authorization: Bearer
// <MCP_API_KEY>` acts as the user named by MCP_SERVICE_USER_EMAIL, which must
// be a verified, non-admin account. Only read requests are allowed.
const authenticateApiKey = async (req, res, next, bearer) => {
  if (!apiKeyMatches(bearer, process.env.MCP_API_KEY)) {
    return res.status(401).json({ message: "Invalid API key" });
  }

  if (!isApiKeyRequestAllowed(req)) {
    return res
      .status(403)
      .json({ message: "API key access is read-only" });
  }

  const email = process.env.MCP_SERVICE_USER_EMAIL?.trim();
  if (!email) {
    return res.status(401).json({ message: "API key access is not configured" });
  }

  const user = await User.findOne({ email }).select("-password");
  if (!user) {
    return res.status(401).json({ message: "Service user not found" });
  }
  if (!user.isVerified) {
    return res.status(403).json({ message: "Account not verified" });
  }
  if (user.role !== UserRoleEnum.USER) {
    return res
      .status(403)
      .json({ message: "Service user must have the user role" });
  }

  req.user = user;
  req.authMethod = "apiKey";
  next();
};

export const authenticate = async (req, res, next) => {
  try {
    const token = req.cookies?.token; // or whatever you named your cookie

    // console.log("cookies:", req.cookies);
    // console.log("token:", token);
    if (!token) {
      const bearer = getBearerToken(req);
      if (bearer) {
        return await authenticateApiKey(req, res, next, bearer);
      }
      return res.status(401).json({ message: "No token, unauthorized" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET); // use your actual secret
    // console.log("decoded:", decoded);

    // const users = await User.find().select("-password");
    // console.log("users:", users);

    const user = await User.findById(decoded.userId).select("-password");
    // const user = await User.findOne({ email: decoded.email }).select("-password");
    // console.log("user:", user);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    // Accounts awaiting admin approval hold a valid cookie but no access
    if (!user.isVerified) {
      return res.status(403).json({ message: "Account not verified" });
    }

    req.user = user; // ✅ attach to request
    next();
  } catch (err) {
    console.error("Auth middleware error:", err.message);
    return res.status(401).json({ message: "Unauthorized" });
  }
};
