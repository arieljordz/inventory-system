import { Router } from "express";
import {
  googleLogin,
  getMe,
  logout,
} from "../controllers/authController.js";
import { authenticate } from "../middlewares/authMiddleware.js"; 

const router = Router();

router.post("/google-login", googleLogin);
router.get("/me", authenticate, getMe);
// No auth needed to clear the cookie, so unverified users can sign out too
router.post("/logout", logout);

export default router;
