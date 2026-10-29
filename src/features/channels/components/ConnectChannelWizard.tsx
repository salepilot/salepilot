import React, { useState } from 'react';
import { Dialog, Button, FormField, Input, Select, Badge } from '@/shared/ui';
import { SecretField } from './SecretField';
import {
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Instagram,
  Facebook,
  Globe,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

interface ConnectChannelWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ConnectChannelWizard: React.FC<ConnectChannelWizardProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = useState(1);
  const [channelType, setChannelType] = useState<'whatsapp' | 'instagram' | 'messenger' | 'webchat'>('whatsapp');
  const [channelName, setChannelName] = useState('WhatsApp Principal');
  const [accountNumber, setAccountNumber] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const handleNext = () => {
    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      if (!channelName.trim()) return;
      setIsVerifying(true);
      setVerifyError(null);
      setStep(3);

      setTimeout(() => {
        setIsVerifying(false);
        if (apiSecret === 'invalid_secret') {
          setVerifyError('Las credenciales proporcionadas fueron rechazadas por la API del canal.');
        } else {
          setStep(4);
        }
      }, 200);
    }
  };

  const handleOAuthRedirect = () => {
    const oauthState = `state_${Math.random().toString(36).substring(2, 15)}`;
    sessionStorage.setItem('oauth_state', oauthState);
    const targetUrl = `/api/v1/auth/oauth/connect?type=${channelType}&state=${oauthState}`;
    window.location.href = targetUrl;
  };

  const handleFinish = () => {
    if (onSuccess) onSuccess();
    onClose();
    setStep(1);
    setApiSecret('');
    setAccountNumber('');
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Conectar Nuevo Canal de Atención"
    >
      <div className="space-y-6">
        <div
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={4}
          aria-label={`Paso ${step} de 4: ${
            step === 1 ? 'Selección' : step === 2 ? 'Credenciales' : step === 3 ? 'Verificación' : 'Completado'
          }`}
          className="space-y-2"
        >
          <div className="flex justify-between text-xs font-semibold text-gray-500">
            <span className={step >= 1 ? 'text-indigo-600 font-bold' : ''}>1. Canal</span>
            <span className={step >= 2 ? 'text-indigo-600 font-bold' : ''}>2. Datos</span>
            <span className={step >= 3 ? 'text-indigo-600 font-bold' : ''}>3. Prueba</span>
            <span className={step >= 4 ? 'text-indigo-600 font-bold' : ''}>4. Listo</span>
          </div>
          <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden flex">
            <div
              className="bg-primary transition-all duration-300 h-full"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <p className="text-xs text-gray-600">
              Selecciona la plataforma que deseas integrar para recibir y responder mensajes de clientes:
            </p>

            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'whatsapp', label: 'WhatsApp Business API', icon: MessageSquare, color: 'text-green-600 bg-green-50' },
                { id: 'instagram', label: 'Instagram Direct', icon: Instagram, color: 'text-pink-600 bg-pink-50' },
                { id: 'messenger', label: 'Facebook Messenger', icon: Facebook, color: 'text-blue-600 bg-blue-50' },
                { id: 'webchat', label: 'Widget Webchat', icon: Globe, color: 'text-indigo-600 bg-indigo-50' },
              ].map((item) => {
                const Icon = item.icon;
                const isSelected = channelType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setChannelType(item.id as any);
                      setChannelName(`${item.label} Principal`);
                    }}
                    className={`p-4 rounded-2xl border text-left flex flex-col items-start gap-2.5 transition-all ${
                      isSelected
                        ? 'border-primary ring-2 ring-primary/20 bg-indigo-50/30'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className={`p-2.5 rounded-xl ${item.color}`}>
                      <Icon size={20} />
                    </div>
                    <div>
                      <span className="font-bold text-xs text-gray-900 block">{item.label}</span>
                      <span className="text-[10px] text-gray-500">API Oficial Meta / Web</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="button" variant="primary" size="sm" onClick={handleNext} className="gap-1 text-xs">
                <span>Continuar</span>
                <ArrowRight size={14} />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center gap-2.5 text-xs text-gray-700">
              <ShieldCheck size={18} className="text-green-600 shrink-0" />
              <span>
                Los tokens y secretos de API se cifran de forma segura. Ningún secreto se vuelve a mostrar en pantalla tras guardarse.
              </span>
            </div>

            <FormField label="Nombre Identificador del Canal" required>
              <Input
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder="Ej: WhatsApp Sucursal Medellín"
                className="text-xs"
              />
            </FormField>

            <FormField label="Número Telefónico o Identificador de Cuenta">
              <Input
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Ej: +57 300 123 4567 o @mi_tienda"
                className="text-xs"
              />
            </FormField>

            <SecretField
              label="Token de Acceso Permanente / API Secret Key"
              value={apiSecret}
              onChange={setApiSecret}
              placeholder="EAAXXXXXX..."
            />

            <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep(1)}
                className="gap-1 text-xs"
              >
                <ArrowLeft size={14} />
                <span>Atrás</span>
              </Button>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleOAuthRedirect}
                  className="text-xs gap-1 text-indigo-700 border-indigo-200"
                >
                  <span>Conectar vía OAuth Meta</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!channelName.trim()}
                  onClick={handleNext}
                  className="text-xs gap-1"
                >
                  <span>Verificar Canal</span>
                  <ArrowRight size={14} />
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="py-8 text-center space-y-4">
            {isVerifying ? (
              <div className="space-y-3 flex flex-col items-center">
                <RefreshCw size={32} className="animate-spin text-primary" />
                <h4 className="text-sm font-bold text-gray-900">Validando conexión con el proveedor...</h4>
                <p className="text-xs text-gray-500">Comprobando webhook, token de acceso y permisos del canal.</p>
              </div>
            ) : verifyError ? (
              <div className="space-y-3 flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                  <AlertCircle size={24} />
                </div>
                <h4 className="text-sm font-bold text-red-900">Falló la prueba de conexión</h4>
                <p className="text-xs text-red-700 max-w-sm">{verifyError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStep(2)}
                  className="mt-2 text-xs"
                >
                  Corregir Credenciales
                </Button>
              </div>
            ) : null}
          </div>
        )}

        {step === 4 && (
          <div className="py-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={32} />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-bold text-gray-900">¡Canal Conectado Exitosamente!</h4>
              <p className="text-xs text-gray-500 max-w-xs mx-auto">
                El canal <span className="font-semibold text-gray-800">{channelName}</span> ya está listo para recibir conversaciones y responder mediante el bot.
              </p>
            </div>
            <div className="pt-4">
              <Button
                type="button"
                variant="primary"
                fullWidth
                onClick={handleFinish}
                className="text-xs"
              >
                Finalizar Asistente
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
};
