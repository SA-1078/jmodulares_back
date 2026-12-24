import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { paginate, Pagination } from 'nestjs-typeorm-paginate';
import { Lead } from './lead.entity';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { QueryDto } from '../common/dto/query.dto';
import { runInBackground } from '../common/utils/background.util';
import { getPrimaryFrontendUrl } from '../common/utils/frontend-url.util';
import { escapeHtml } from '../common/utils/html.util';
import { MailService } from '../mail/mail.service';

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class CrmService {
  private readonly logger = new Logger(CrmService.name);

  constructor(
    @InjectRepository(Lead)
    private readonly leadRepository: Repository<Lead>,
    private readonly mailService: MailService,
  ) {}

  async create(createLeadDto: CreateLeadDto): Promise<Lead> {
    const lead = this.leadRepository.create({
      ...createLeadDto,
      email: createLeadDto.email.trim().toLowerCase(),
    });
    const savedLead = await this.leadRepository.save(lead);
    const nombre = escapeHtml(savedLead.nombre);

    // Automate: Send email notification to Admin (Non-blocking)
    runInBackground(
      'Correo de nuevo lead',
      this.mailService.sendMail({
        to: process.env.MAIL_USER || '',
        subject: `Nuevo Lead: ${savedLead.nombre}`,
        message: `
                <h1>Nuevo Mensaje de Contacto</h1>
                <p><strong>Cliente:</strong> ${nombre}</p>
                <p><strong>Email:</strong> ${escapeHtml(savedLead.email)}</p>
                <p><strong>Teléfono:</strong> ${escapeHtml(savedLead.telefono)}</p>
                <p><strong>Mensaje:</strong></p>
                <p style="white-space: pre-line">${escapeHtml(savedLead.mensaje)}</p>
                <hr>
                <p>Gestionar en: <a href="${getPrimaryFrontendUrl()}/admin/leads">Panel Administrativo</a></p>
            `,
      }),
    );

    // Automate: Auto-response to Client + Status Update
    if (await this.shouldAutoRespond(savedLead.email)) {
      runInBackground(
        'Respuesta automática a lead',
        this.mailService
          .sendMail({
            to: savedLead.email,
            subject: 'Hemos recibido tu solicitud - JModulares',
            message: `
                    <div style="font-family: Arial, sans-serif; color: #333;">
                        <h2 style="color: #D96B43;">¡Hola!</h2>
                        <p>Hemos recibido tu solicitud correctamente.</p>
                        <p>Un asesor comercial revisará tu consulta y se comunicará contigo en breve.</p>
                        <br>
                        <p>Gracias por confiar en <strong>JModulares</strong>.</p>
                        <hr>
                        <small style="color: #666;">Este es un mensaje automático, por favor no respondas a este correo.</small>
                    </div>
                `,
          })
          .then(async () => {
            // Update status to 'CONTACTADO' only if email sent successfully
            savedLead.estado = 'CONTACTADO';
            await this.leadRepository.save(savedLead);
            this.logger.log(
              `Auto-response sent to ${savedLead.email} and status updated to CONTACTADO`,
            );
          }),
      );
    }

    return savedLead;
  }

  /**
   * El correo lo escribe cualquiera: una sola respuesta al día y sin texto del
   * formulario, para que no sirva para enviar mensajes a terceros.
   */
  private async shouldAutoRespond(email: string): Promise<boolean> {
    if (!email) return false;
    const recent = await this.leadRepository.countBy({
      email,
      fecha: MoreThan(new Date(Date.now() - DAY_MS)),
    });
    return recent <= 1;
  }

  async findAll(queryDto: QueryDto): Promise<Pagination<Lead>> {
    const { page, limit, search } = queryDto;
    const query = this.leadRepository.createQueryBuilder('lead');

    if (search) {
      // Filtrar leads por nombre o email
      query
        .where('lead.nombre ILIKE :search', { search: `%${search}%` })
        .orWhere('lead.email ILIKE :search', { search: `%${search}%` });
    }

    query.orderBy('lead.id_lead', 'DESC');

    return await paginate<Lead>(query, { page, limit });
  }

  async findOne(id: number): Promise<Lead | null> {
    return await this.leadRepository.findOne({ where: { id_lead: id } });
  }

  async update(id: number, updateLeadDto: UpdateLeadDto): Promise<Lead | null> {
    const lead = await this.findOne(id);
    if (!lead) return null;

    Object.assign(lead, updateLeadDto);
    return await this.leadRepository.save(lead);
  }

  async remove(id: number): Promise<Lead | null> {
    const lead = await this.findOne(id);
    if (!lead) return null;

    return await this.leadRepository.remove(lead);
  }
}
