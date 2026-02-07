/* Get the current session
 * @returns {Promise<Session>} The current session
 * {
   "session": {
     "id": "string",
     "expiresAt": null,
     "token": "string",
     "createdAt": null,
     "updatedAt": null,
     "ipAddress": "string",
     "userAgent": "string",
     "userId": "string",
     "activeOrganizationId": "string",
     "impersonatedBy": "string"
   },
   "user": {
     "id": "string",
     "name": "string",
     "email": "string",
     "emailVerified": true,
     "image": "string",
     "createdAt": null,
     "updatedAt": null,
     "role": "string",
     "banned": true,
     "banReason": "string",
     "banExpires": null,
     "twoFactorEnabled": true,
     "stripeCustomerId": "string"
   }
 }
 */
