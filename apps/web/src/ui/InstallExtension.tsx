export function InstallExtension() {
  const zip = `${import.meta.env.BASE_URL}cricanytime-extension.zip`;
  return (
    <div className="install">
      <h2>One quick setup</h2>
      <p>
        CricAnytime reads live scores from Cricinfo through a small Chrome extension, so everything runs in your own
        browser. No account or server needed.
      </p>
      <ol>
        <li>
          <a href={zip} download>Download the extension</a> and unzip it.
        </li>
        <li>
          Open <code>chrome://extensions</code> and switch on <b>Developer mode</b> (top right).
        </li>
        <li>
          Click <b>Load unpacked</b> and pick the unzipped folder.
        </li>
        <li>Reload this page.</li>
      </ol>
      <p className="muted">
        Want to see the arena first? <a href="#/practice">Open practice mode</a> (a recorded match, clearly marked as not live).
      </p>
    </div>
  );
}
