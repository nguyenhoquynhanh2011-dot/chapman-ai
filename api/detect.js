export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.ROBOFLOW_API_KEY;
  const modelId =
    process.env.ROBOFLOW_MODEL_ID ||
    "qunh-anhs-workspace/so_hat_nhua-2-rfdetr-small-t1";

  if (!apiKey) {
    return res
      .status(500)
      .json({ error: "Thiếu cấu hình ROBOFLOW_API_KEY trên server." });
  }

  try {
    const body = req.body || {};
    const rawInput =
      body.imageBase64 ?? body.image ?? body.base64 ?? body.file ?? "";

    if (typeof rawInput !== "string" || !rawInput.trim()) {
      return res.status(400).json({
        error: "Thiếu dữ liệu ảnh hợp lệ.",
        receivedKeys: Object.keys(body),
      });
    }

    // Loại bỏ tiền tố data:image/...;base64, nếu có
    const cleanBase64 = rawInput
      .trim()
      .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");

    if (!cleanBase64) {
      return res.status(400).json({ error: "Chuỗi base64 ảnh bị rỗng." });
    }

    // Nếu gửi dạng 0.35 thì đổi sang 35; nếu đã là 35 thì giữ nguyên
    let rawConf = Number(body.confidence ?? 40);
    if (!Number.isNaN(rawConf) && rawConf > 0 && rawConf <= 1) {
      rawConf = rawConf * 100;
    }
    const confValue = Math.max(5, Math.min(95, Number(rawConf) || 40));

    const roboflowUrl = `https://detect.roboflow.com/${modelId}?api_key=${encodeURIComponent(
      apiKey
    )}&confidence=${confValue}`;

    const rfResponse = await fetch(roboflowUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: cleanBase64,
    });

    const data = await rfResponse.json();
    if (!rfResponse.ok) {
      return res.status(rfResponse.status).json({
        error:
          data?.message ||
          `Roboflow trả về mã lỗi ${rfResponse.status}. Vui lòng kiểm tra Model hoặc hạn ngạch.`,
      });
    }

    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({
      error: "Không thể kết nối tới máy chủ nhận diện AI.",
      detail: err.message,
    });
  }
}

