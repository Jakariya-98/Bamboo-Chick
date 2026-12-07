import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
const envDir=fileURLToPath(new URL('../',import.meta.url));
export default defineConfig(({mode})=>{const env=loadEnv(mode,envDir,'');const target=`http://localhost:${env.PORT||5000}`;return {plugins:[react()],resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},envDir,server:{host:'localhost',port:5173,strictPort:true,fs:{allow:[fileURLToPath(new URL('./',import.meta.url)),fileURLToPath(new URL('../shared/',import.meta.url))]},proxy:{'/api':target,'/uploads':target}}};});
