/* EmailJS settings — used to email a teammate when you share your CV with them.
 *
 * 1. Sign up at https://www.emailjs.com (free: 200 emails a month).
 * 2. Email Services → Add New Service → connect the Gmail account that will send the emails.
 * 3. Email Templates → Create New Template. Use these variables in the template:
 *      {{to_name}}  {{to_email}}  {{from_name}}  {{cv_link}}  {{message}}
 *    and set the "To Email" field of the template to {{to_email}}.
 * 4. Account → General → copy your Public Key.
 * 5. Paste the three IDs below, save, and bump ?v= in the HTML files.
 *
 * Leave them empty and sharing still works: the person gets access, and you can copy the link yourself.
 */
export const EMAILJS = {
  serviceId: "",
  templateId: "",
  publicKey: ""
};
