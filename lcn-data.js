"use strict";
// LCN (Ancestra Lumina, Cimetière Notre-Dame-des-Neiges) node map data.
// Source: "LCN - SYSTEM SHEET" (Drive 1_K2BaOKPk2iGqp3IcU63Fuwwg1mfPv9WsaHuSDw5JWg), DEVICES + NAMING tabs, read 2026-12-09.
// Spares (rack xxx) are left out. Pins (GPS) are not in the sheet: they are placed on the map and exported to pins.json.

window.LCN = {
  // Rough area around the cemetery; the map stays centred inside it.
  bbox: [45.494, -73.625, 45.514, -73.592],
  center: { lat: 45.5035, lon: -73.6075 },

  zones: [
    { code: "Z00", name: "Accueil", node: "HUB" },
    { code: "Z01", name: "Naître", node: "01A" },
    { code: "Z02", name: "Apprendre", node: "01B" },
    { code: "Z03", name: "Aimer", node: "01C" },
    { code: "Z04", name: "Évoluer", node: "01D" },
    { code: "Z05", name: "Lutter", node: "01D" },
    { code: "Z06", name: "Honorer", node: "01E" },
    { code: "Z07", name: "Célébrer", node: "01F" },
    { code: "Z08", name: "S'élever", node: "01A" },
  ],

  // Node = rack. Devices: [ID suffix, model]. Public copy: IP addresses removed on purpose.. Rack location from the DEVICES "Location" column.
  nodes: {
    HUB: { location: "Naître (HUB)", devices: [
      ["RTR01", "UDM Pro"], ["SWM01", "USW-Pro-Aggregation"], ["SWM02", "USW-Pro-Max-24-PoE"],
      ["SWM03", "USW-Pro-Max-24-PoE"], ["NAS00", "RS822+ HA virtual"], ["NAS01", "RS822+"],
      ["NAS02", "RS822+"], ["OPC01", "HP Z2 SFF"], ["TAB01", "iPad"],
      ["UPS01", "APC SMX2200"], ["PDN01", "Synaccess NP-1601DU"], ["WAP01", "U7 Outdoor"],
      ["SEN01", "DL-100-E-W"], ["XAG01", "X-300"], ["XAG02", "X-300"],
      ["PAN01", "HP Z2 SFF (Pangolin)"], ["AUP01", "MRX7-D"], ["AUP02", "MRX7-D"],
    ] },
    "01A": { location: "Naître", devices: [
      ["SWM01", "USW-Pro-Max-24-PoE"], ["SWM02", "USW-Pro-Max-24-PoE"], ["SWM03", "Netron NS8 IP"],
      ["LXN01", "Netron EN12"], ["LXN02", "Netron EN6 IP (field)"],
      ["WAP01", "U7 Outdoor"], ["WAP02", "U7 Outdoor"], ["SEN01", "DL-100-E-W"],
      ["CAM01", "G5 PTZ"], ["CAM02", "G5 PTZ (S'élever)"],
      ["AMP01–05", "XMV8280-D ×5"],
      ["PIX01–10", "PixLite 16 Mk2 (Z1 field)"], ["PIX11–25", "PixLite 16 Mk2 (Z8 field)"],
      ["PIX26–27", "PixLite MK3 A4 (candles)"], ["PIX28", "PixLite 16 Mk2 (arch)"],
    ] },
    "01B": { location: "Apprendre", devices: [
      ["SWM01", "USW-Pro-Max-24-PoE"], ["LXN01", "Netron EN12"], ["WAP01", "U7 Outdoor"],
      ["SEN01", "DL-100-E-W"], ["CAM01", "G5 PTZ"], ["AMP01–02", "XMV8280-D ×2"],
      ["LAS01", "Kvant LogoLas-18"], ["PIX01", "PixLite MK3 A4 (ladder)"],
    ] },
    "01C": { location: "Aimer", devices: [
      ["SWM01", "USW-Pro-Max-24-PoE"], ["LXN01", "Netron EN12"], ["WAP01", "U7 Outdoor"],
      ["SEN01", "DL-100-E-W"], ["CAM01", "G5 PTZ"], ["AMP01–02", "XMV8280-D ×2"],
      ["PIX01", "PixLite MK3 A4 (neon flex)"],
    ] },
    "01D": { location: "Évoluer", devices: [
      ["SWM01", "USW-Pro-Max-24-PoE"], ["SWM02–03", "USW-Flex-Mini ×2"],
      ["LXN01", "Netron EN12"], ["LXN02", "Netron EP4 (fountain)"],
      ["WAP01", "U7 Outdoor"], ["SEN01", "DL-100-E-W"], ["TMP01–02", "Tempest Blizzard"],
      ["CAM01", "G5 PTZ"], ["CAM02", "G5 PTZ (Lutter)"],
      ["AMP01–03", "XMV8280-D ×3"], ["AMP04", "XMV4280-D"],
      ["PRJ01–02", "Barco G100-W22"], ["VDE01", "Magewell NDI-SDI"],
      ["PDR01–02", "IP Titan (Lutter media bars)"],
    ] },
    "01E": { location: "Honorer", devices: [
      ["SWM01", "USW-Pro-Max-24-PoE"], ["LXN01", "Netron EN12"], ["WAP01", "U7 Outdoor"],
      ["SEN01", "DL-100-E-W"], ["CAM01", "AI Theta 360"], ["AMP01–02", "XMV8280-D ×2"],
      ["AIO01", "Dante AVIO 2ch in"],
    ] },
    "01F": { location: "Célébrer", devices: [
      ["SWM01", "USW-Pro-Max-24-PoE"], ["LXN01", "Netron EN12"], ["WAP01", "U7 Outdoor"],
      ["SEN01", "DL-100-E-W"], ["TMP01", "Tempest Blizzard"], ["CAM01", "G5 PTZ"],
      ["AMP01–03", "XMV8280-D ×3"], ["PRJ01", "Barco G62-W14"], ["VDE01", "Magewell NDI-HDMI"],
    ] },
  },

  landmarks: [
    { key: "BASECAMP", label: "Base Camp", icon: "⛺" },
    { key: "ENTRANCE", label: "Entrée public", icon: "🚪" },
  ],
};
