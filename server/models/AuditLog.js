import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false, // set to true if user is always involved
    },
    description: {
      type: String,
      required: false,
    },
    collectionName: {
      type: String,
      required: true,
    },
    // Optional: some actions (backups, restores) are not tied to one document
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      required: false,
    },
    before: {
      type: Object,
      default: null,
    },
    after: {
      type: Object,
      default: null,
    },
    ip: {
      type: String,
      default: "",
    },
    userAgent: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

export default mongoose.model("AuditLog", auditLogSchema);
