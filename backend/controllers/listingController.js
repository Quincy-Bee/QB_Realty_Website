import Listing from "../models/Listing.js";
import createResourceController from "./resourceController.js";

export default createResourceController({
  Model: Listing,
  entityType: "Listing",
  allowPermanentDelete: true,
  searchableFields: [
    "address.street",
    "address.apartment",
    "address.city",
    "address.zipCode",
    "description"
  ],
  populateFields: ["assignedTo", "createdBy", "owner", "prospect"]
});