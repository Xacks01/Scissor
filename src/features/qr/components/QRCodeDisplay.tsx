import React, { useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Input } from "../../../components/ui/Input";

interface QRCodeDisplayProps {
  shortUrl: string;
  slug: string;
}

export const QRCodeDisplay = ({ shortUrl, slug }: QRCodeDisplayProps) => {
  const [fgColor, setFgColor] = useState("#0f172a");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [level, setLevel] = useState<"L" | "M" | "Q" | "H">("H");
  const [logoSrc, setLogoSrc] = useState<string | null>(null);
  const [logoName, setLogoName] = useState<string>("");

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoName(file.name);
      const reader = new FileReader();
      reader.onload = (event) => {
        setLogoSrc(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setLogoSrc(null);
    setLogoName("");
  };

  // Trigger SVG download client-side
  const downloadSVG = () => {
    const svgEl = document.getElementById("scissor-qr-svg") as HTMLElement | null;
    if (!svgEl) return;
    const svgString = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);
    
    const dlLink = document.createElement("a");
    dlLink.href = svgUrl;
    dlLink.download = `qr_${slug}.svg`;
    document.body.appendChild(dlLink);
    dlLink.click();
    document.body.removeChild(dlLink);
  };

  // Trigger PNG download client-side
  const downloadPNG = () => {
    const canvasEl = document.getElementById("scissor-qr-canvas") as HTMLCanvasElement | null;
    if (!canvasEl) return;
    const pngUrl = canvasEl.toDataURL("image/png");
    
    const dlLink = document.createElement("a");
    dlLink.href = pngUrl;
    dlLink.download = `qr_${slug}.png`;
    document.body.appendChild(dlLink);
    dlLink.click();
    document.body.removeChild(dlLink);
  };

  const imageSettings = logoSrc
    ? {
        src: logoSrc,
        height: 40,
        width: 40,
        excavate: true,
      }
    : undefined;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
      {/* Settings Column */}
      <Card className="flex flex-col gap-6 border-slate-800 bg-slate-900/50">
        <div>
          <h3 className="text-lg font-bold text-slate-100">Customize QR Code</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure the layout, colors, and branding of your link's QR code.
          </p>
        </div>

        {/* Color pickers */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Foreground Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                className="w-10 h-10 border border-slate-800 bg-transparent rounded-lg cursor-pointer"
              />
              <span className="text-xs font-mono text-slate-300 uppercase">{fgColor}</span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Background Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="w-10 h-10 border border-slate-800 bg-transparent rounded-lg cursor-pointer"
              />
              <span className="text-xs font-mono text-slate-300 uppercase">{bgColor}</span>
            </div>
          </div>
        </div>

        {/* Error Correction Selection */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Error Correction Level
          </label>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value as any)}
            className="w-full px-4 py-2.5 bg-slate-900/80 border border-slate-800 rounded-xl text-slate-100 focus:outline-none focus:border-indigo-500/50 transition-all text-sm"
          >
            <option value="L">L - Low (7% recovery)</option>
            <option value="M">M - Medium (15% recovery)</option>
            <option value="Q">Q - Quartile (25% recovery)</option>
            <option value="H">H - High (30% recovery - best for logos)</option>
          </select>
        </div>

        {/* Logo upload overlay */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Center Logo Overlay
          </label>
          {logoSrc ? (
            <div className="flex items-center justify-between p-3 bg-slate-950/60 border border-slate-800 rounded-xl">
              <div className="flex items-center gap-2">
                <img src={logoSrc} className="w-8 h-8 rounded object-contain bg-white p-0.5" alt="Logo preview" />
                <span className="text-xs text-slate-300 font-medium truncate max-w-[150px]">
                  {logoName}
                </span>
              </div>
              <button
                onClick={handleRemoveLogo}
                className="text-xs font-semibold text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="relative border border-dashed border-slate-800 hover:border-slate-700 transition-colors rounded-xl p-4 text-center cursor-pointer">
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="1.5"
                stroke="currentColor"
                className="w-6 h-6 text-slate-500 mx-auto mb-2"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" />
              </svg>
              <span className="text-xs text-slate-400 font-semibold">Upload custom branding PNG/JPG</span>
            </div>
          )}
        </div>
      </Card>

      {/* QR Code Preview Column */}
      <Card className="flex flex-col items-center justify-center gap-8 border-slate-800 bg-slate-900/50 p-8 min-h-[360px]">
        {/* Render canvas used for PNG download (hidden/small, or actual display) */}
        <div className="hidden">
          <QRCodeCanvas
            id="scissor-qr-canvas"
            value={shortUrl}
            size={512}
            fgColor={fgColor}
            bgColor={bgColor}
            level={level}
            imageSettings={imageSettings}
          />
        </div>

        {/* Render SVG used for screen display and SVG download */}
        <div className="p-6 bg-white rounded-2xl shadow-xl shadow-slate-950/20 border border-slate-200">
          <QRCodeSVG
            id="scissor-qr-svg"
            value={shortUrl}
            size={200}
            fgColor={fgColor}
            bgColor={bgColor}
            level={level}
            imageSettings={imageSettings}
          />
        </div>

        <div className="text-center">
          <div className="text-xs font-mono text-slate-400 select-all">{shortUrl}</div>
        </div>

        {/* Download Buttons */}
        <div className="flex gap-4 w-full">
          <Button onClick={downloadPNG} variant="outline" className="flex-1 font-bold">
            Download PNG
          </Button>
          <Button onClick={downloadSVG} variant="secondary" className="flex-1 font-bold">
            Download SVG
          </Button>
        </div>
      </Card>
    </div>
  );
};
