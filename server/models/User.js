import mongoose from "mongoose";
import { UserRoleEnum } from "../enums/enums.js";

function stripPassword(_doc, ret) {
  delete ret.password;
  return ret;
}

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    picture: { type: String },
    // bcrypt hash: never loaded by default and never serialized.
    // Use .select("+password") where a hash is genuinely needed.
    password: { type: String, select: false },
    role: {
      type: String,
      enum: Object.values(UserRoleEnum),
      default: UserRoleEnum.USER,
    },
    isVerified: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    // select:false does not cover documents built in memory (e.g. the result
    // of User.create), so also drop the hash whenever a doc is converted.
    toJSON: { transform: stripPassword },
    toObject: { transform: stripPassword },
  }
);

const User = mongoose.model("User", userSchema);
export default User;
