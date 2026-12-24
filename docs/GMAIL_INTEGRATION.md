# Gmail Integration

## Configure Google OAuth

1. In Google Cloud Console, enable the Gmail API and configure the OAuth consent screen. If the app is in testing mode, add the Gmail account you will connect as a test user.
2. Create a **Web application** OAuth client.
3. Add this exact URL under **Authorized redirect URIs**:

   ```text
   http://localhost:5100/api/v1/integrations/gmail/callback
   ```

4. Put the client ID and a newly generated client secret in `backend/.env`:

   ```dotenv
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-new-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:5100/api/v1/integrations/gmail/callback
   ```

   Keep the client secret only in the local environment file. Do not paste it into chat, commit it, or put it in frontend configuration.
5. Restart the backend so it reloads `backend/.env`.
6. Sign in as an admin, open **Integrations**, choose **Connect Gmail**, and complete Google's consent flow. Make the connected Gmail mailbox the default sender, or select it in the composer.

The OAuth client must allow the requested Gmail scopes: `gmail.readonly`, `gmail.send`, and `gmail.modify`, as well as `openid`, `email`, and `profile`.

If a client secret has been exposed, revoke it in Google Cloud Console and generate a replacement before configuring the app.
