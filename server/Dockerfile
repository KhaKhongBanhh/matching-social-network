FROM node:20-alpine

WORKDIR /app

# Install build tools if any native modules need compilation
RUN apk add --no-cache python3 make g++

COPY package*.json ./

RUN npm install

COPY . .

# Ensure uploads directory exists
RUN mkdir -p uploads

EXPOSE 3000

CMD ["node", "index.js"]

