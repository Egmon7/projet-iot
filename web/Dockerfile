FROM node:22-alpine AS build
WORKDIR /app
COPY . .
RUN npm install && npm run build
FROM nginx:1.27-alpine
RUN apk add --no-cache openssl && openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj /CN=localhost -keyout /etc/nginx/key.pem -out /etc/nginx/cert.pem
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
