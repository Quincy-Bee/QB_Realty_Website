QB REALTY CRM BULK IMPORT - IMPLEMENTATION FILES

Files:
1. backend/controllers/contactImportController.js (new)
2. backend/routes/contacts.js (complete replacement)
2a. backend/index.js (complete replacement; raises JSON request limit for larger CSV batches)
3. admin/src/pages/CRMImport.jsx (new page component)
4. admin/src/pages/CRMImport.css (new stylesheet)

Backend route:
POST /api/contacts/import
Requires the existing Bearer token in sessionStorage key qb_admin_token.

Import behavior:
- Upload multiple CSV files in the CRM import page.
- Filename suggestions: NY Apartments / contacts / Past Rental Clients -> Rental Leads; export -> Agent Database; Landlords -> Landlords; Expired -> Expired.
- Audience can be changed for each file before importing.
- Existing contacts are deduplicated by email or phone; duplicates within the same batch are also skipped.
- Email and SMS marketing status remain Unknown; no consent is inferred.
- Original CSV row data is retained in sourceDetails, plus import source and audience metadata.
- Imports up to 2,000 rows per batch.

Important integration:
CRMImport.jsx is a standalone page component. To show it in the admin app, add a route in admin/src/App.jsx or render it from the existing CRM page. I did not replace CRM.jsx because the latest full CRM page source (including its profile/edit/archive workflows) was not available in the retrievable project file; replacing it from an older snapshot would risk removing working features.
