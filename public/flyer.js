// Reduce el flyer en el navegador y lo sube al bucket público "flyers" de Supabase.
window.uploadFlyer = async file => {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("El flyer debe ser JPG, PNG o WebP.");
  const img = await createImageBitmap(file).catch(() => { throw new Error("No pudimos leer esa imagen. Prueba con otra."); });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .85));
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  const { error } = await sb.storage.from("flyers").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new Error("No se pudo subir el flyer. Intenta de nuevo.");
  return sb.storage.from("flyers").getPublicUrl(path).data.publicUrl;
};
window.removeFlyer = url => {
  const path = String(url || "").split("/object/public/flyers/")[1];
  return path ? sb.storage.from("flyers").remove([path]) : null;
};
