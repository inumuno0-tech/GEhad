export async function generate(file, tone) {
  const fallback = file
    ? { store: "校園茶坊", name: "珍珠奶茶", qty: 2, total: 130 }
    : {
        text:
          {
            可愛: "你的珍奶還在等你付錢 🧋",
            幽默: "錢包在找失散多年的零用錢 😂",
            正經: "請方便時完成轉帳，謝謝！",
          }[tone] || "記得還款喔",
      };
  const key = process.env.AI_API_KEY;
  if (key)
    try {
      const prompt = file
        ? "辨識收據，只輸出 JSON {store:店名,name:所有品項合併成字串,qty:總數量,total:新台幣整數總額}"
        : "產生一句繁中" +
          tone +
          '催款提醒，20字內，不含金額人名，輸出 JSON {"text":"..."}';
      const data = file?.buffer.toString("base64"),
        mimeType = file?.mimetype;
      const gem = process.env.AI_PROVIDER === "gemini";
      const body = gem
        ? {
            contents: [
              {
                parts: [
                  { text: prompt },
                  ...(file ? [{ inlineData: { mimeType, data } }] : []),
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }
        : {
            model: "gpt-4o-mini",
            response_format: { type: "json_object" },
            messages: [
              {
                role: "user",
                content: [
                  { type: "text", text: prompt },
                  ...(file
                    ? [
                        {
                          type: "image_url",
                          image_url: {
                            url: "data:" + mimeType + ";base64," + data,
                          },
                        },
                      ]
                    : []),
                ],
              },
            ],
          };
      const r = await fetch(
        gem
          ? "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
          : "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(gem
              ? { "x-goog-api-key": key }
              : { Authorization: "Bearer " + key }),
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(20000),
        },
      );
      const j = await r.json(),
        v = JSON.parse(
          gem
            ? j.candidates[0].content.parts[0].text
            : j.choices[0].message.content,
        );
      if (
        file
          ? typeof v.name === "string" && v.total > 0 && v.qty > 0
          : typeof v.text === "string"
      )
        return v;
    } catch {}
  return { ...fallback, mock: true };
}
