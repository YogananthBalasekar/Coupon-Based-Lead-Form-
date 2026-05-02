import mongoose from "mongoose";

const leadSchema = new mongoose.Schema(
  {
    name: String,
    phone: String,
    email: String,
    city: String,
    requirementType: String,
    budget: Number,
    message: String,
    couponCode: String,
    discount: Number,
    finalPrice: Number,
  },
  { timestamps: true }
);

export default mongoose.model("Lead", leadSchema);