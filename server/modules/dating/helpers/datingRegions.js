// Vietnam Administrative Divisions by Open Admin Data (CC BY 4.0).
// https://github.com/open-admin-data/vietnam-administrative-divisions/blob/main/data/all-province.json
// https://creativecommons.org/licenses/by/4.0/
// Adapted to province codes, Vietnamese names, and representative coordinates.
const regions = [
  { code: '01', name: 'Hà Nội', lat: 21, lon: 105.698 },
  { code: '04', name: 'Cao Bằng', lat: 22.746, lon: 106.083 },
  { code: '08', name: 'Tuyên Quang', lat: 22.49, lon: 105.099 },
  { code: '11', name: 'Điện Biên', lat: 21.477, lon: 103.232 },
  { code: '12', name: 'Lai Châu', lat: 22.318, lon: 103.185 },
  { code: '14', name: 'Sơn La', lat: 21.195, lon: 104.069 },
  { code: '15', name: 'Lào Cai', lat: 22.061, lon: 104.347 },
  { code: '19', name: 'Thái Nguyên', lat: 22.024, lon: 105.824 },
  { code: '20', name: 'Lạng Sơn', lat: 21.774, lon: 106.728 },
  { code: '22', name: 'Quảng Ninh', lat: 21.264, lon: 107.223 },
  { code: '24', name: 'Bắc Ninh', lat: 21.243, lon: 106.167 },
  { code: '25', name: 'Phú Thọ', lat: 20.707, lon: 105.333 },
  { code: '31', name: 'Hải Phòng', lat: 20.876, lon: 106.47 },
  { code: '33', name: 'Hưng Yên', lat: 20.453, lon: 106.463 },
  { code: '37', name: 'Ninh Bình', lat: 20.312, lon: 106.046 },
  { code: '38', name: 'Thanh Hóa', lat: 20.047, lon: 105.317 },
  { code: '40', name: 'Nghệ An', lat: 19.237, lon: 104.944 },
  { code: '42', name: 'Hà Tĩnh', lat: 18.291, lon: 105.735 },
  { code: '44', name: 'Quảng Trị', lat: 17.241, lon: 106.527 },
  { code: '46', name: 'Huế', lat: 16.332, lon: 107.517 },
  { code: '48', name: 'Đà Nẵng', lat: 15.631, lon: 107.966 },
  { code: '51', name: 'Quảng Ngãi', lat: 14.769, lon: 108.143 },
  { code: '52', name: 'Gia Lai', lat: 13.89, lon: 108.438 },
  { code: '56', name: 'Khánh Hòa', lat: 12.069, lon: 108.961 },
  { code: '66', name: 'Đắk Lắk', lat: 12.707, lon: 108.47 },
  { code: '68', name: 'Lâm Đồng', lat: 11.674, lon: 107.968 },
  { code: '75', name: 'Đồng Nai', lat: 11.437, lon: 107.034 },
  { code: '79', name: 'TP. Hồ Chí Minh', lat: 10.993, lon: 106.638 },
  { code: '80', name: 'Tây Ninh', lat: 10.694, lon: 106.123 },
  { code: '82', name: 'Đồng Tháp', lat: 10.429, lon: 105.999 },
  { code: '86', name: 'Vĩnh Long', lat: 9.995, lon: 106.292 },
  { code: '91', name: 'An Giang', lat: 10.179, lon: 105.096 },
  { code: '92', name: 'Cần Thơ', lat: 9.744, lon: 105.757 },
  { code: '96', name: 'Cà Mau', lat: 9.136, lon: 105.182 },
];

const byCode = new Map(regions.map(region => [region.code, region]));
const regionOptions = regions.map(({ code, name }) => ({ code, name }))
  .sort((first, second) => first.name.localeCompare(second.name, 'vi'));

function regionDistances(originCode) {
  const origin = byCode.get(originCode);
  if (!origin) return new Map();
  const radians = degrees => degrees * Math.PI / 180;
  const originLat = radians(origin.lat);
  return new Map(regions.map(({ code, lat, lon }) => {
    const targetLat = radians(lat);
    const deltaLon = radians(lon - origin.lon);
    const haversine = Math.sin((targetLat - originLat) / 2) ** 2 +
      Math.cos(originLat) * Math.cos(targetLat) * Math.sin(deltaLon / 2) ** 2;
    const distance = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, haversine)));
    return [code, distance];
  }));
}

module.exports = { regionOptions, regionDistances, isRegionCode: code => byCode.has(code) };
