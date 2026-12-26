
import express from "express";
import Listing from "../models/Listing.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const records = await Listing.find({
      transactionType: "Sale",
      status: { $in: ["Active", "Coming Soon"] },
      isArchived: false
    })
      .select(
  "address borough neighborhood transactionType propertyType price bedrooms bathrooms squareFeet status description features photos videos listingDate listingUrl"
)
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    res.set("Cache-Control", "no-store");

    return res.json({ records });
  } catch (error) {
    console.error("Unable to retrieve public listings:", error);

    return res.status(500).json({
      message: "Unable to retrieve public listings."
    });
  }
});

export default router;
