export function SetupNote() {
  return (
    <div className="setup-note" role="status">
      <p><strong>Uploads are off until Cloudinary is connected.</strong></p>
      <p>
        Copy <code>.env.example</code> to <code>.env.local</code>, paste your <code>CLOUDINARY_URL</code> from
        the Cloudinary console (Settings, API Keys), then restart the app.
      </p>
    </div>
  );
}
