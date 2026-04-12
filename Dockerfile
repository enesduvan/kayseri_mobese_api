# Temel imaj olarak hafif bir Node sürümü kullanıyoruz
FROM node:18-slim

# Puppeteer'ın çalışması için gereken Linux bağımlılıklarını kuruyoruz
# (Chrome'un çalışması için fontlar ve sistem kütüphaneleri şarttır)
RUN apt-get update \
    && apt-get install -y wget gnupg \
    && wget -q -O - https://dl-ssl.google.com/linux/linux_signing_key.pub | gpg --dearmor -o /usr/share/keyrings/googlechrome-linux-keyring.gpg \
    && sh -c 'echo "deb [arch=amd64 signed-by=/usr/share/keyrings/googlechrome-linux-keyring.gpg] http://dl.google.com/linux/chrome/deb/ stable main" >> /etc/apt/sources.list.d/google.list' \
    && apt-get update \
    && apt-get install -y google-chrome-stable fonts-ipafont-gothic fonts-wqy-zenhei fonts-thai-tlwg fonts-kacst fonts-freefont-ttf libxss1 \
      --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# Uygulama için çalışma dizini oluştur
WORKDIR /usr/src/app

# Sadece package.json dosyalarını kopyala (önbelleği verimli kullanmak için)
COPY package*.json ./

# NPM paketlerini kur
RUN npm install

# Puppeteer'ın indirdiği Chromium yerine kurduğumuz Google Chrome'u kullanmasını sağla
# Bu, Docker ortamlarında daha stabil çalışır
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome-stable

# Proje dosyalarının geri kalanını kopyala
COPY . .

# Uygulamanın çalışacağı portu dışarı aç (index.js içindeki process.env.PORT'a denk gelir)
EXPOSE 3000

# Kodu çalıştır
CMD [ "npm", "start" ]