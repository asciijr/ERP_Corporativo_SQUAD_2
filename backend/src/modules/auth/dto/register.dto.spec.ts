import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ALLOWED_UNDERGRADUATE_COURSES,
  INVALID_UNDERGRADUATE_COURSE_MESSAGE,
  RegisterDto,
} from './register.dto';

const validBody = {
  name: 'Luís Fellipe Pereira Melo',
  email: 'luis.melo@asciiej.com.br',
  ufuEmail: 'luis.melo@ufu.br',
  password: 'Ascii@2026',
  birthDate: '2003-05-14',
  phone: '34999998888',
  cpf: '12345678901',
  ufuRegistration: '12111BCC001',
  course: 'Bacharelado em Ciência da Computação',
};

async function courseErrors(course: unknown): Promise<string[]> {
  const dto = plainToInstance(RegisterDto, { ...validBody, course });
  const errors = await validate(dto);
  return errors
    .filter((error) => error.property === 'course')
    .flatMap((error) => Object.values(error.constraints ?? {}));
}

describe('RegisterDto: course', () => {
  it('should list the two FACOM/UFU bachelor courses plus "Outros"', () => {
    expect([...ALLOWED_UNDERGRADUATE_COURSES]).toEqual([
      'Bacharelado em Ciência da Computação',
      'Bacharelado em Sistemas de Informação',
      'Outros',
    ]);
  });

  it.each(ALLOWED_UNDERGRADUATE_COURSES)('should accept course %s', async (course) => {
    expect(await courseErrors(course)).toEqual([]);
  });

  it.each(['Engenharia Elétrica', 'outros', ''])('should reject course "%s"', async (course) => {
    expect(await courseErrors(course)).toContain(INVALID_UNDERGRADUATE_COURSE_MESSAGE);
  });
});
