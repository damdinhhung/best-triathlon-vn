// Suy ra địa điểm ("Thành phố, Quốc gia") từ tên giải. Dùng cho races.location.
// Giải đổi địa điểm theo năm (World Championship...) xử lý theo năm và tên ở BY_YEAR.
// Tên giải mới không khớp quy tắc nào → trả về null, cần bổ sung vào bảng.

const BY_YEAR = [
  // IRONMAN World Championship: Kona trừ các năm chia nam/nữ ở Nice (2023 nam, 2024 nữ, 2025 nam)
  [/IRONMAN World Championship/, (year, name) => {
    if (year === 2021) return 'St. George, Mỹ';
    const nice = (year === 2023 || year === 2025) ? /Men/.test(name) && !/Women/.test(name)
      : year === 2024 ? /Women/.test(name) : false;
    return nice ? 'Nice, Pháp' : 'Kona, Mỹ';
  }],
  [/IRONMAN 70\.3 World Championship/, year => ({
    2014: 'Mont-Tremblant, Canada', 2015: 'Zell am See, Áo', 2016: 'Mooloolaba, Úc',
    2017: 'Chattanooga, Mỹ', 2018: 'Nelson Mandela Bay, Nam Phi', 2019: 'Nice, Pháp',
    2021: 'St. George, Mỹ', 2022: 'St. George, Mỹ', 2023: 'Lahti, Phần Lan',
    2024: 'Taupō, New Zealand', 2025: 'Marbella, Tây Ban Nha', 2026: 'Nice, Pháp'
  })[year] || null],
  [/IRONMAN European Championship/, year => ({ 2014: 'Frankfurt, Đức', 2015: 'Frankfurt, Đức' })[year] || null]
];

// Quy tắc theo thứ tự — quy tắc cụ thể đứng trước quy tắc chung
const RULES = [
  // Việt Nam
  [/Phu Quoc/, 'Phú Quốc, Việt Nam'],
  [/IRONMAN (70\.3 )?(Vietnam|Da Nang)|Sunrise Sprint Viet Nam/, 'Đà Nẵng, Việt Nam'],
  // Đông Nam Á
  [/Langkawi|IRONMAN Malaysia/, 'Langkawi, Malaysia'],
  [/Desaru Coast/, 'Desaru Coast, Malaysia'],
  [/Putrajaya/, 'Putrajaya, Malaysia'],
  [/Bintan/, 'Bintan, Indonesia'],
  [/Bangsaen/, 'Bang Saen, Thái Lan'],
  [/70\.3 Thailand/, 'Phuket, Thái Lan'],
  [/Subic Bay/, 'Subic Bay, Philippines'],
  [/Davao/, 'Davao, Philippines'],
  [/Puerto Princesa/, 'Puerto Princesa, Philippines'],
  [/Bohol/, 'Bohol, Philippines'],
  [/Cam Sur/, 'Camarines Sur, Philippines'],
  [/Lapu[ -]Lapu|70\.3 Philippines|Asia-Pacific Championship Philippines/, 'Lapu-Lapu, Philippines'],
  [/^\d{4} Singapore/, 'Singapore, Singapore'],
  // Đông Á
  [/Kenting|70\.3 Taiwan/, 'Kenting, Đài Loan'],
  [/IRONMAN Taiwan/, 'Penghu, Đài Loan'],
  [/Shanghai/, 'Thượng Hải, Trung Quốc'],
  [/Xiamen/, 'Hạ Môn, Trung Quốc'],
  [/Hefei/, 'Hợp Phì, Trung Quốc'],
  [/Hengqin/, 'Hoành Cầm, Trung Quốc'],
  [/Qujing/, 'Khúc Tĩnh, Trung Quốc'],
  [/Dali/, 'Đại Lý, Trung Quốc'],
  [/Gurye/, 'Gurye, Hàn Quốc'],
  [/Jeju/, 'Jeju, Hàn Quốc'],
  [/South Hokkaido/, 'Hokuto, Nhật Bản'],
  [/Kaga Spa/, 'Kaga, Nhật Bản'],
  // Nam Á, Trung Á, Trung Đông, châu Phi
  [/Colombo/, 'Colombo, Sri Lanka'],
  [/Astana/, 'Astana, Kazakhstan'],
  [/Muscat|70\.3 Oman/, 'Muscat, Oman'],
  [/Dubai/, 'Dubai, UAE'],
  [/Bahrain/, 'Manama, Bahrain'],
  [/Rwanda/, 'Rubavu, Rwanda'],
  [/IRONMAN South Africa/, 'Nelson Mandela Bay, Nam Phi'],
  // Úc, New Zealand
  [/Sunshine Coast/, 'Sunshine Coast, Úc'],
  [/Melbourne/, 'Melbourne, Úc'],
  [/Geelong/, 'Geelong, Úc'],
  [/Cairns/, 'Cairns, Úc'],
  [/Tasmania/, 'Hobart, Úc'],
  [/Western Australia/, 'Busselton, Úc'],
  [/Western Sydney/, 'Penrith, Úc'],
  [/Port Macquarie|IRONMAN Australia/, 'Port Macquarie, Úc'],
  [/City2Surf|Runaway Sydney/, 'Sydney, Úc'],
  [/UTA50/, 'Blue Mountains, Úc'],
  [/New Zealand/, 'Taupō, New Zealand'],
  [/Tarawera/, 'Rotorua, New Zealand'],
  // Châu Âu
  [/Nice/, 'Nice, Pháp'],
  [/Aix-en-Provence|Pays D'Aix/, 'Aix-en-Provence, Pháp'],
  [/Vichy/, 'Vichy, Pháp'],
  [/Tours Metropole/, 'Tours, Pháp'],
  [/Les Sables d'Olonne/, "Les Sables-d'Olonne, Pháp"],
  [/Frankfurt/, 'Frankfurt, Đức'],
  [/Hamburg/, 'Hamburg, Đức'],
  [/Duisburg/, 'Duisburg, Đức'],
  [/Erkner/, 'Erkner, Đức'],
  [/Emilia Romagna/, 'Cervia, Ý'],
  [/Barcelona/, 'Calella, Tây Ban Nha'],
  [/Vitoria-Gasteiz/, 'Vitoria-Gasteiz, Tây Ban Nha'],
  [/Cascais/, 'Cascais, Bồ Đào Nha'],
  [/Thun/, 'Thun, Thụy Sĩ'],
  [/70\.3 Switzerland/, 'Rapperswil-Jona, Thụy Sĩ'],
  [/St\. Polten/, 'St. Pölten, Áo'],
  [/Copenhagen/, 'Copenhagen, Đan Mạch'],
  [/Elsinore/, 'Helsingør, Đan Mạch'],
  [/Kalmar/, 'Kalmar, Thụy Điển'],
  [/Tallinn/, 'Tallinn, Estonia'],
  [/Leeds/, 'Leeds, Anh'],
  [/IRONMAN UK/, 'Bolton, Anh'],
  [/Dun Laoghaire/, 'Dún Laoghaire, Ireland'],
  [/Westfriesland/, 'Hoorn, Hà Lan'],
  [/Knokke-Heist/, 'Knokke-Heist, Bỉ'],
  [/Luxembourg/, 'Remich, Luxembourg'],
  [/Pula/, 'Pula, Croatia'],
  [/Hradec Kr/, 'Hradec Králové, Séc'],
  // Mexico, Trung & Nam Mỹ
  [/Cozumel/, 'Cozumel, Mexico'],
  [/Los Cabos/, 'Los Cabos, Mexico'],
  [/Monterrey/, 'Monterrey, Mexico'],
  [/Acapulco/, 'Acapulco, Mexico'],
  [/Riviera Nayarit/, 'Riviera Nayarit, Mexico'],
  [/Costa Rica/, 'Guanacaste, Costa Rica'],
  [/Panama/, 'Panama City, Panama'],
  [/Cartagena/, 'Cartagena, Colombia'],
  // Canada
  [/Ottawa/, 'Ottawa, Canada'],
  [/Mont-Tremblant|70\.3 Canada/, 'Mont-Tremblant, Canada'],
  [/IRONMAN Canada/, 'Whistler, Canada'],
  [/Calgary/, 'Calgary, Canada'],
  [/Muskoka/, 'Huntsville, Canada'],
  [/70\.3 Victoria/, 'Victoria, Canada'],
  // Mỹ
  [/70\.3 Hawaii/, 'Kohala Coast, Mỹ'],
  [/Arizona/, 'Tempe, Mỹ'],
  [/Atlantic City/, 'Atlantic City, Mỹ'],
  [/Augusta/, 'Augusta, Mỹ'],
  [/Austin/, 'Austin, Mỹ'],
  [/Boulder/, 'Boulder, Mỹ'],
  [/Chattanooga/, 'Chattanooga, Mỹ'],
  [/Coeur d'Alene/, "Coeur d'Alene, Mỹ"],
  [/Dallas-Little Elm/, 'Little Elm, Mỹ'],
  [/Eagleman|IRONMAN Maryland/, 'Cambridge, Mỹ'],
  [/Gulf Coast|IRONMAN Florida/, 'Panama City Beach, Mỹ'],
  [/70\.3 Florida/, 'Haines City, Mỹ'],
  [/Indian Wells/, 'La Quinta, Mỹ'],
  [/Lake Tahoe/, 'Lake Tahoe, Mỹ'],
  [/Lake Placid/, 'Lake Placid, Mỹ'],
  [/70\.3 Maine/, 'Old Orchard Beach, Mỹ'],
  [/New Orleans/, 'New Orleans, Mỹ'],
  [/70\.3 New York/, 'Jones Beach, Mỹ'],
  [/North Carolina/, 'Wilmington, Mỹ'],
  [/Oceanside/, 'Oceanside, Mỹ'],
  [/Omaha/, 'Omaha, Mỹ'],
  [/70\.3 Oregon/, 'Salem, Mỹ'],
  [/Raleigh/, 'Raleigh, Mỹ'],
  [/Santa Cruz/, 'Santa Cruz, Mỹ'],
  [/Santa Rosa|Vineman/, 'Santa Rosa, Mỹ'],
  [/Silverman/, 'Henderson, Mỹ'],
  [/St\. George/, 'St. George, Mỹ'],
  [/Superfrog/, 'Imperial Beach, Mỹ'],
  [/Syracuse/, 'Syracuse, Mỹ'],
  [/Texas/, 'The Woodlands, Mỹ'],
  [/Virginia's Blue Ridge/, 'Roanoke, Mỹ'],
  [/Waco/, 'Waco, Mỹ'],
  [/Maple Valley/, 'Maple Valley, Mỹ'],
  [/Tri-Cities/, 'Tri-Cities, Mỹ'],
  [/Wisconsin/, 'Madison, Mỹ'],
  [/IRONMAN California/, 'Sacramento, Mỹ'],
  [/Canyons Endurance/, 'Auburn, Mỹ'],
  [/Rock 'n' Roll Arizona/, 'Phoenix, Mỹ'],
  [/Rock 'n' Roll DC/, 'Washington, D.C., Mỹ'],
  [/Rock 'n' Roll San Antonio/, 'San Antonio, Mỹ'],
  [/Rock 'n' Roll San Diego/, 'San Diego, Mỹ'],
  [/Rock 'n' Roll San Jose/, 'San Jose, Mỹ']
];

// 70.3 Texas tổ chức ở Galveston, khác IRONMAN Texas (The Woodlands)
RULES.unshift([/70\.3 Texas/, 'Galveston, Mỹ']);

function locationFor(raceName, raceYear) {
  for (const [pattern, resolve] of BY_YEAR) {
    if (pattern.test(raceName)) return resolve(raceYear, raceName);
  }
  for (const [pattern, location] of RULES) {
    if (pattern.test(raceName)) return location;
  }
  return null;
}

module.exports = { locationFor };
