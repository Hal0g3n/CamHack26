export function CameraSelect({
  cameras,
  onChoose,
}: {
  cameras: MediaDeviceInfo[];
  onChoose: (deviceId: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      Use another camera
      <select
        className="min-h-12 rounded-pill border-4 border-ink bg-white px-4 text-ink"
        defaultValue=""
        onChange={(e) => onChoose(e.target.value)}
      >
        <option value="" disabled>
          Choose…
        </option>
        {cameras.map((camera, i) => (
          <option key={camera.deviceId} value={camera.deviceId}>
            {camera.label || `Camera ${i + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
}
