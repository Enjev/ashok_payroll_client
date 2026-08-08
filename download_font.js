const https = require('https');
const fs = require('fs');

const url = 'https://github.com/googlefonts/noto-fonts/raw/main/hinted/ttf/NotoSansTamil/NotoSansTamil-Regular.ttf';
const dest = 'NotoSansTamil-Regular.ttf';

https.get(url, (response) => {
    const file = fs.createWriteStream(dest);
    response.pipe(file);
    file.on('finish', () => {
        file.close(() => {
            const buffer = fs.readFileSync(dest);
            const base64 = buffer.toString('base64');
            const tsContent = 'export const NotoSansTamilBase64 = "' + base64 + '";\n';
            fs.writeFileSync('src/fonts/NotoSansTamilBase64.ts', tsContent);
            console.log('Font generated at src/fonts/NotoSansTamilBase64.ts');
        });
    });
}).on('error', (err) => {
    console.error('Error downloading:', err.message);
});
