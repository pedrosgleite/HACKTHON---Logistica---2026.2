"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PainelTransporteController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
let PainelTransporteController = class PainelTransporteController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    listarNotas() {
        return this.prisma.painelNotaTransporte.findMany({
            orderBy: { triadoEm: 'desc' },
            take: 100,
        });
    }
    async associarPlaca(id, placaInformada, token) {
        const expectedToken = process.env.MOTOR_TRIAGEM_API_TOKEN?.trim();
        if (!expectedToken) {
            throw new common_1.ServiceUnavailableException('A associação de placas não está configurada no Motor de Triagem.');
        }
        if (token !== expectedToken) {
            throw new common_1.UnauthorizedException('Token interno inválido.');
        }
        const placaNormalizada = typeof placaInformada === 'string'
            ? placaInformada.toUpperCase().replace(/[^A-Z0-9]/g, '')
            : '';
        if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placaNormalizada)) {
            throw new common_1.BadRequestException('Informe uma placa brasileira válida.');
        }
        const nota = await this.prisma.painelNotaTransporte.findUnique({
            where: { id },
            select: { id: true, statusNota: true },
        });
        if (!nota) {
            throw new common_1.NotFoundException('Nota de transporte não encontrada.');
        }
        if (nota.statusNota === 'CANCELADA' || nota.statusNota === 'CONCLUIDA') {
            throw new common_1.BadRequestException('Não é possível alterar a placa de uma nota cancelada ou concluída.');
        }
        return this.prisma.painelNotaTransporte.update({
            where: { id },
            data: {
                placaVeiculo: `${placaNormalizada.slice(0, 3)}-${placaNormalizada.slice(3)}`,
            },
        });
    }
};
exports.PainelTransporteController = PainelTransporteController;
__decorate([
    (0, common_1.Get)('notas'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PainelTransporteController.prototype, "listarNotas", null);
__decorate([
    (0, common_1.Patch)('notas/:id/placa'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('placaVeiculo')),
    __param(2, (0, common_1.Headers)('x-argos-internal-token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], PainelTransporteController.prototype, "associarPlaca", null);
exports.PainelTransporteController = PainelTransporteController = __decorate([
    (0, common_1.Controller)('painel-transporte'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], PainelTransporteController);
//# sourceMappingURL=painel-transporte.controller.js.map