package com.mysticarsenal.awaken;

import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.entity.IceArrowEntity;
import com.mysticarsenal.entity.MeteorEntity;
import com.mysticarsenal.entity.PhantomEchoEntity;
import com.mysticarsenal.item.AimUtil;
import com.mysticarsenal.item.GravityHammerItem;
import com.mysticarsenal.item.SoulScytheItem;
import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LightningBolt;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.EvokerFangs;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.event.entity.living.LivingAttackEvent;
import net.minecraftforge.event.entity.living.LivingHurtEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import org.joml.Vector3f;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Chieu phim G va phim R cua 12 vu khi, can bang cho PvP:
 * sat thuong vua phai, khong che ngan (toi da ~1.5 giay), chieu lon co bao truoc de ne.
 */
@Mod.EventBusSubscriber(modid = MysticArsenal.MODID)
public final class PvpSkills {
    public static final String PARRY = "mysticarsenal_parry";
    public static final String SHIELD = "mysticarsenal_flameshield";
    public static final String MARK_UNTIL = "mysticarsenal_mark_until";
    public static final String MARK_BY = "mysticarsenal_mark_by";

    // ================================================================== tien ich
    public static DamageSource atk(ServerPlayer p) {
        return p.damageSources().playerAttack(p);
    }

    public static DamageSource magic(ServerPlayer p) {
        return p.damageSources().indirectMagic(p, p);
    }

    /** Ke dich hop le dang nam trong tam ngam (xuyen khong qua tuong). */
    @Nullable
    public static LivingEntity lookTarget(ServerPlayer p, double range) {
        Vec3 eye = p.getEyePosition(), look = p.getViewVector(1.0F);
        BlockHitResult block = p.level().clip(new ClipContext(eye, eye.add(look.scale(range)), ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, p));
        // 1) Tam ngam cham dung hitbox (noi rong 0.6 block cho de trung)
        EntityHitResult hit = ProjectileUtil.getEntityHitResult(p.level(), p, eye, block.getLocation(),
                p.getBoundingBox().expandTowards(look.scale(range)).inflate(1.5),
                e -> e instanceof LivingEntity le && Skills.isTarget(p, le) && e.isPickable(), 0.36F);
        if (hit != null) return (LivingEntity) hit.getEntity();
        // 2) Ho tro ngam: ke dich gan huong nhin nhat (goc rong hon khi o gan)
        LivingEntity best = null;
        double bestScore = Double.MAX_VALUE;
        for (LivingEntity e : p.level().getEntitiesOfClass(LivingEntity.class, p.getBoundingBox().inflate(range),
                e -> Skills.isTarget(p, e))) {
            Vec3 to = e.getBoundingBox().getCenter().subtract(eye);
            double dist = to.length();
            if (dist > range + e.getBbWidth() * 0.5 || dist < 1.0E-3) continue;
            double cos = to.normalize().dot(look);
            double minCos = dist < 4 ? 0.5 : 0.87; // 60 do khi sat ben, 30 do khi xa
            if (cos < minCos || !p.hasLineOfSight(e)) continue;
            double score = (1 - cos) * 6 + dist / range;
            if (score < bestScore) {
                bestScore = score;
                best = e;
            }
        }
        return best;
    }

    /** Dich chuyen toi canh muc tieu: thu sau lung, hai ben, phia truoc; khong duoc thi tra ve false. */
    public static boolean teleportNear(ServerPlayer p, LivingEntity t, Vec3 preferDir, double dist) {
        Vec3 d = preferDir.multiply(1, 0, 1);
        if (d.lengthSqr() < 1.0E-4) d = t.position().subtract(p.position()).multiply(1, 0, 1);
        if (d.lengthSqr() < 1.0E-4) d = new Vec3(1, 0, 0);
        d = d.normalize();
        double r = dist + t.getBbWidth() * 0.5;
        for (int i = 0; i < 8; i++) {
            double a = (i % 2 == 0 ? 1 : -1) * Math.PI * ((i + 1) / 2) / 4.0;
            Vec3 dir = new Vec3(d.x * Math.cos(a) - d.z * Math.sin(a), 0, d.x * Math.sin(a) + d.z * Math.cos(a));
            if (safeTeleport(p, t.position().add(dir.scale(r)))) return true;
        }
        return false;
    }

    /** Dich chuyen an toan (khong ket vao khoi). */
    public static boolean safeTeleport(ServerPlayer p, Vec3 pos) {
        for (int up = 0; up <= 2; up++) {
            Vec3 at = pos.add(0, up, 0);
            AABB box = p.getBoundingBox().move(at.subtract(p.position()));
            if (p.level().noCollision(p, box)) {
                p.teleportTo(at.x, at.y, at.z);
                p.resetFallDistance();
                return true;
            }
        }
        return false;
    }

    /** Xoay nguoi choi nhin ve phia diem cho truoc. */
    public static void face(ServerPlayer p, Vec3 at) {
        Vec3 d = at.subtract(p.getEyePosition());
        float yaw = (float) (Mth.atan2(d.z, d.x) * (180F / Math.PI)) - 90.0F;
        float pitch = (float) -(Mth.atan2(d.y, d.horizontalDistance()) * (180F / Math.PI));
        p.teleportTo(p.serverLevel(), p.getX(), p.getY(), p.getZ(), yaw, pitch);
    }

    /** Chuot phai Kiem Bong Ma - Bong Ma Luot: dich chuyen ra sau lung ke dich dang ngam (8 block). */
    public static boolean shadowStep(ServerPlayer p) {
        LivingEntity t = lookTarget(p, 8);
        if (t == null) return false;
        Vec3 from = p.position();
        if (!teleportNear(p, t, t.getLookAngle().scale(-1), 1.0)) return false;
        face(p, t.getEyePosition());
        t.hurt(atk(p), 5.0F);
        t.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 10, 1));
        ServerLevel level = p.serverLevel();
        level.sendParticles(ParticleTypes.SOUL, from.x, from.y + 1, from.z, 20, 0.3, 0.6, 0.3, 0.02);
        level.sendParticles(ParticleTypes.REVERSE_PORTAL, p.getX(), p.getY(1.0), p.getZ(), 30, 0.3, 0.6, 0.3, 0.05);
        sound(p, SoundEvents.ENDERMAN_TELEPORT, 1.0F, 1.4F);
        return true;
    }

    /** Chuot phai Kiem Huyet Nguyen - Huyet Kich: lao toi ke dich dang ngam (7 block), chem va hut mau. */
    public static boolean bloodLunge(ServerPlayer p) {
        LivingEntity t = lookTarget(p, 7);
        if (t == null) return false;
        if (t.distanceTo(p) > 2.5 && !teleportNear(p, t, p.position().subtract(t.position()), 0.9)) return false;
        face(p, t.getEyePosition());
        if (t.hurt(atk(p), 8.0F)) p.heal(4.0F);
        t.addEffect(new MobEffectInstance(MobEffects.WITHER, 60, 0));
        p.serverLevel().sendParticles(new DustParticleOptions(new Vector3f(0.8F, 0.0F, 0.05F), 1.5F), t.getX(), t.getY(1.0), t.getZ(), 30, 0.3, 0.6, 0.3, 0.0);
        sound(p, SoundEvents.PLAYER_ATTACK_STRONG, 1.2F, 0.6F);
        return true;
    }

    /** Diem cuoi khi lao ngang ve phia truoc toi da dist block (dung truoc tuong). */
    public static Vec3 dashEnd(ServerPlayer p, double dist) {
        Vec3 dir = p.getLookAngle().multiply(1, 0, 1).normalize();
        Vec3 from = p.position().add(0, 0.6, 0);
        BlockHitResult hit = p.level().clip(new ClipContext(from, from.add(dir.scale(dist)), ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, p));
        return hit.getLocation().subtract(dir.scale(0.7)).subtract(0, 0.6, 0);
    }

    /** Gay sat thuong cho moi muc tieu nam tren doan thang a -> b (do rong r). */
    public static void hitPath(ServerPlayer p, Vec3 a, Vec3 b, double r, java.util.function.Consumer<LivingEntity> onHit) {
        Vec3 seg = b.subtract(a);
        for (LivingEntity e : Skills.enemies(p, seg.length() + 4)) {
            Vec3 c = e.position().add(0, e.getBbHeight() / 2, 0);
            double f = Mth.clamp(c.subtract(a).dot(seg) / Math.max(seg.lengthSqr(), 1.0E-4), 0, 1);
            if (a.add(seg.scale(f)).add(0, 1, 0).distanceTo(c) < r) onHit.accept(e);
        }
    }

    /** Muc tieu trong hinh non phia truoc. */
    public static List<LivingEntity> cone(ServerPlayer p, double range, double degrees) {
        Vec3 eye = p.getEyePosition(), look = p.getLookAngle();
        double cos = Math.cos(Math.toRadians(degrees / 2));
        return Skills.enemies(p, range + 1).stream().filter(e -> {
            Vec3 to = e.getBoundingBox().getCenter().subtract(eye);
            return to.length() <= range + 0.5 && to.normalize().dot(look) >= cos;
        }).toList();
    }

    private static void line(ServerLevel level, ParticleOptions particle, Vec3 a, Vec3 b, int n) {
        for (int i = 0; i <= n; i++) {
            Vec3 q = a.add(b.subtract(a).scale(i / (double) n));
            level.sendParticles(particle, q.x, q.y, q.z, 1, 0.05, 0.05, 0.05, 0.0);
        }
    }

    private static void sound(ServerPlayer p, net.minecraft.sounds.SoundEvent s, float vol, float pitch) {
        p.serverLevel().playSound(null, p.getX(), p.getY(), p.getZ(), s, SoundSource.PLAYERS, vol, pitch);
    }

    private static void fang(ServerLevel level, ServerPlayer p, double x, double z, float yaw, int delay) {
        double y = com.mysticarsenal.boss.BossUtil.groundY(level, x, z, p.getY() - 4, p.getY() + 2);
        if (!Double.isNaN(y)) level.addFreshEntity(new EvokerFangs(level, x, y, z, yaw, delay, p));
    }

    // ================================================================== Kiem Bong Ma
    /** G - Ao Anh Phan Don: 1.5 giay chan don ke tiep va phan cong. */
    public static boolean phantomG(ServerPlayer p, ItemStack s) {
        p.getPersistentData().putLong(PARRY, p.level().getGameTime() + 30);
        p.serverLevel().sendParticles(ParticleTypes.SOUL, p.getX(), p.getY(1.0), p.getZ(), 20, 0.5, 0.6, 0.5, 0.02);
        sound(p, SoundEvents.ALLAY_ITEM_TAKEN, 1.0F, 0.6F);
        return true;
    }

    /** R - Bong Ma Phan Than: bong ma hien sau 4 ke dich gan nhat, 1.5 giay sau cung chem. */
    public static void phantomR(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        int n = 0;
        for (LivingEntity t : Skills.enemies(p, 10)) {
            if (n++ >= 4) break;
            Vec3 back = t.position().subtract(p.position()).multiply(1, 0, 1).normalize().scale(1.6);
            level.addFreshEntity(new PhantomEchoEntity(level, p, t, s.copyWithCount(1), 8.0F, t.position().add(back)));
        }
        sound(p, SoundEvents.WITHER_AMBIENT, 0.6F, 1.6F);
    }

    // ================================================================== Bua Trong Luc
    /** G - Luc Hut: keo ke dich dang ngam ve phia ban. */
    public static boolean hammerG(ServerPlayer p, ItemStack s) {
        LivingEntity t = lookTarget(p, 14);
        if (t == null) return false;
        Vec3 to = p.position().subtract(t.position());
        t.setDeltaMovement(to.normalize().scale(Math.min(1.8, to.length() * 0.22)).add(0, 0.3, 0));
        t.hurtMarked = true;
        t.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 20, 1));
        line(p.serverLevel(), ParticleTypes.REVERSE_PORTAL, p.getEyePosition().add(p.getLookAngle().scale(1.5)), t.getBoundingBox().getCenter(), 16);
        sound(p, SoundEvents.WARDEN_SONIC_CHARGE, 0.8F, 1.6F);
        return true;
    }

    /** R - Sup Do Trong Luc: hut ke dich trong 10 block roi dap xuong sau 0.7 giay. */
    public static void hammerR(ServerPlayer p, ItemStack s) {
        for (LivingEntity e : Skills.enemies(p, 10)) {
            Vec3 to = p.position().subtract(e.position());
            e.setDeltaMovement(to.normalize().scale(Math.min(1.6, to.length() * 0.16)).add(0, 0.3, 0));
            e.hurtMarked = true;
        }
        p.serverLevel().sendParticles(ParticleTypes.REVERSE_PORTAL, p.getX(), p.getY(1.0), p.getZ(), 150, 5, 1.2, 5, 0.0);
        sound(p, SoundEvents.WARDEN_SONIC_CHARGE, 1.2F, 1.2F);
        Skills.later(14, () -> {
            if (p.isAlive()) GravityHammerItem.slam(p.serverLevel(), p, 1.0F, 0.0F);
        });
    }

    // ================================================================== Cung Thoi Gian
    /** R - Ngung Dong Thoi Gian: ke dich trong 10 block dung yen 1.5 giay, ban duoc tang toc. */
    public static void chronoR(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        for (LivingEntity e : Skills.enemies(p, 10)) {
            e.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 30, 9, false, true));
            e.addEffect(new MobEffectInstance(MobEffects.JUMP, 30, 200, false, false));
            e.addEffect(new MobEffectInstance(MobEffects.WEAKNESS, 30, 1, false, true));
            e.addEffect(new MobEffectInstance(MobEffects.GLOWING, 30, 0, false, false));
            e.setDeltaMovement(Vec3.ZERO);
            e.hurtMarked = true;
            level.sendParticles(ParticleTypes.END_ROD, e.getX(), e.getY(1.0), e.getZ(), 12, 0.4, 0.6, 0.4, 0.0);
        }
        p.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SPEED, 60, 1));
        for (int i = 0; i < 60; i++) {
            double a = Math.PI * 2 * i / 60;
            level.sendParticles(ParticleTypes.END_ROD, p.getX() + Math.cos(a) * 5, p.getY() + 0.2, p.getZ() + Math.sin(a) * 5, 1, 0, 0.05, 0, 0.0);
        }
        sound(p, SoundEvents.BELL_RESONATE, 2.0F, 0.6F);
    }

    // ================================================================== Luoi Hai Linh Hon
    /** G - Luoi Hai Cau Hon: chem vong cung phia truoc, keo ke dich lai va lam heo. */
    public static boolean scytheG(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        for (LivingEntity e : cone(p, 5, 110)) {
            e.hurt(atk(p), 9.0F);
            e.addEffect(new MobEffectInstance(MobEffects.WITHER, 40, 0));
            Vec3 to = p.position().subtract(e.position()).normalize();
            e.setDeltaMovement(to.x * 0.6, 0.15, to.z * 0.6);
            e.hurtMarked = true;
        }
        Vec3 look = p.getLookAngle().multiply(1, 0, 1).normalize();
        for (int i = -4; i <= 4; i++) {
            Vec3 d = look.yRot((float) Math.toRadians(i * 12)).scale(3.2);
            level.sendParticles(ParticleTypes.SWEEP_ATTACK, p.getX() + d.x, p.getY(0.6), p.getZ() + d.z, 1, 0, 0, 0, 0);
        }
        sound(p, SoundEvents.PLAYER_ATTACK_SWEEP, 1.2F, 0.5F);
        return true;
    }

    /** R - Luoi Hai Tu Than: xoay chem 14 sat thuong quanh 6 block, hut mau, them linh hon. */
    public static void scytheR(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        int hits = 0;
        for (LivingEntity e : Skills.enemies(p, 6)) {
            if (e.hurt(atk(p), 14.0F)) hits++;
            level.sendParticles(ParticleTypes.SOUL, e.getX(), e.getY(1.0), e.getZ(), 6, 0.3, 0.4, 0.3, 0.05);
        }
        p.heal(hits * 2.5F);
        SoulScytheItem.setSouls(s, SoulScytheItem.getSouls(s) + hits);
        for (int i = 0; i < 24; i++) {
            double a = Math.PI * 2 * i / 24;
            level.sendParticles(ParticleTypes.SWEEP_ATTACK, p.getX() + Math.cos(a) * 3.5, p.getY(0.6), p.getZ() + Math.sin(a) * 3.5, 1, 0, 0, 0, 0);
        }
        sound(p, SoundEvents.SOUL_ESCAPE, 2.0F, 0.6F);
    }

    // ================================================================== Giao Sam Set
    /** G - Loi Bo: lao 7 block, de lai vet set gay sat thuong va lam cham. */
    public static boolean spearG(ServerPlayer p, ItemStack s) {
        Vec3 a = p.position(), b = dashEnd(p, 7);
        ServerLevel level = p.serverLevel();
        hitPath(p, a, b, 1.8, e -> {
            e.hurt(magic(p), 7.0F);
            e.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 20, 1));
        });
        line(level, ParticleTypes.ELECTRIC_SPARK, a.add(0, 1, 0), b.add(0, 1, 0), 30);
        safeTeleport(p, b);
        sound(p, SoundEvents.TRIDENT_RIPTIDE_2, 1.0F, 1.4F);
        return true;
    }

    /** R - Bao Set: 6 tia set, moi tia bao truoc 0.5 giay bang vong sang (ne duoc). */
    public static void spearR(ServerPlayer p, ItemStack s) {
        for (int i = 0; i < 6; i++) {
            Skills.later(i * 10, () -> {
                if (!p.isAlive()) return;
                ServerLevel level = p.serverLevel();
                List<LivingEntity> list = Skills.enemies(p, 14);
                if (list.isEmpty()) return;
                Vec3 at = list.get(level.random.nextInt(list.size())).position();
                for (int k = 0; k < 12; k++) {
                    double a = Math.PI * 2 * k / 12;
                    level.sendParticles(ParticleTypes.ELECTRIC_SPARK, at.x + Math.cos(a) * 1.5, at.y + 0.1, at.z + Math.sin(a) * 1.5, 2, 0, 0, 0, 0);
                }
                Skills.later(10, () -> {
                    LightningBolt bolt = EntityType.LIGHTNING_BOLT.create(level);
                    if (bolt != null) {
                        bolt.moveTo(at.x, at.y, at.z);
                        bolt.setVisualOnly(true);
                        level.addFreshEntity(bolt);
                    }
                    for (LivingEntity e : Skills.enemies(p, 30)) {
                        if (e.position().distanceTo(at) < 1.8) {
                            e.hurt(magic(p), 7.0F);
                            e.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 20, 1));
                        }
                    }
                });
            });
        }
        sound(p, SoundEvents.TRIDENT_THUNDER, 1.5F, 1.0F);
    }

    // ================================================================== Kiem Huyet Nguyen
    /** G - Huyet Chu: danh dau ke dich 6 giay; ban gay them 25% sat thuong va hut mau khi danh no. */
    public static boolean bloodG(ServerPlayer p, ItemStack s) {
        LivingEntity t = lookTarget(p, 16);
        if (t == null) return false;
        t.getPersistentData().putLong(MARK_UNTIL, p.level().getGameTime() + 120);
        t.getPersistentData().putUUID(MARK_BY, p.getUUID());
        t.addEffect(new MobEffectInstance(MobEffects.GLOWING, 120, 0, false, false));
        p.serverLevel().sendParticles(new DustParticleOptions(new Vector3f(0.8F, 0.0F, 0.05F), 1.5F), t.getX(), t.getY(1.0), t.getZ(), 40, 0.4, 0.8, 0.4, 0.0);
        sound(p, SoundEvents.WARDEN_HEARTBEAT, 1.5F, 0.8F);
        return true;
    }

    public static boolean isMarkedBy(LivingEntity target, Player attacker) {
        var d = target.getPersistentData();
        return d.getLong(MARK_UNTIL) > target.level().getGameTime() && d.hasUUID(MARK_BY) && d.getUUID(MARK_BY).equals(attacker.getUUID());
    }

    /** R - Huyet Te: hien 25% mau, 8 giay +40% sat thuong va hut mau manh hon. */
    public static void bloodR(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        if (p.getHealth() > 4.0F) p.hurt(p.damageSources().magic(), p.getHealth() * 0.25F);
        p.getPersistentData().putLong(com.mysticarsenal.item.BloodBladeItem.FRENZY_TAG, level.getGameTime() + 160);
        level.sendParticles(new DustParticleOptions(new Vector3f(0.8F, 0.0F, 0.05F), 2.0F), p.getX(), p.getY(1.0), p.getZ(), 60, 0.8, 1.0, 0.8, 0.0);
        sound(p, SoundEvents.WARDEN_HEARTBEAT, 2.0F, 0.7F);
    }

    // ================================================================== Kiem Hu Khong
    /** G - Hu Khong Bo: dich chuyen toi cho ngam (toi da 14 block), no hu khong noi dap xuong. */
    public static boolean voidG(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        Vec3 eye = p.getEyePosition(), look = p.getViewVector(1.0F);
        BlockHitResult hit = level.clip(new ClipContext(eye, eye.add(look.scale(14)), ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, p));
        Vec3 dest = hit.getLocation().subtract(look.scale(0.6));
        if (hit.getType() == net.minecraft.world.phys.HitResult.Type.BLOCK && hit.getDirection() == net.minecraft.core.Direction.UP) {
            dest = hit.getLocation();
        } else {
            dest = dest.subtract(0, p.getEyeHeight() * 0.5, 0);
        }
        Vec3 from = p.position();
        if (!safeTeleport(p, dest)) return false;
        level.sendParticles(ParticleTypes.REVERSE_PORTAL, from.x, from.y + 1, from.z, 40, 0.3, 0.6, 0.3, 0.1);
        for (LivingEntity e : Skills.enemies(p, 3)) {
            e.hurt(magic(p), 6.0F);
            e.addEffect(new MobEffectInstance(MobEffects.BLINDNESS, 20, 0));
        }
        level.sendParticles(ParticleTypes.PORTAL, p.getX(), p.getY(0.5), p.getZ(), 80, 1.5, 0.5, 1.5, 0.5);
        sound(p, SoundEvents.ENDERMAN_TELEPORT, 1.2F, 0.7F);
        return true;
    }

    /** R - Hu Vo Tram: lao xe khong gian 10 block, 14 sat thuong tren duong. */
    public static void voidR(ServerPlayer p, ItemStack s) {
        Vec3 a = p.position(), b = dashEnd(p, 10);
        ServerLevel level = p.serverLevel();
        hitPath(p, a, b, 2.0, e -> {
            e.hurt(atk(p), 14.0F);
            level.sendParticles(ParticleTypes.SWEEP_ATTACK, e.getX(), e.getY(0.6), e.getZ(), 1, 0, 0, 0, 0);
        });
        line(level, ParticleTypes.REVERSE_PORTAL, a.add(0, 1, 0), b.add(0, 1, 0), 40);
        safeTeleport(p, b);
        sound(p, SoundEvents.ENDERMAN_TELEPORT, 1.5F, 0.6F);
    }

    // ================================================================== Quyen Truong Sao Bang
    /** G - Tinh Quang: tia sao trung ngay ke dich dang ngam (8 sat thuong, phat sang). */
    public static boolean starfallG(ServerPlayer p, ItemStack s) {
        LivingEntity t = lookTarget(p, 32);
        if (t == null) return false;
        t.hurt(magic(p), 8.0F);
        t.addEffect(new MobEffectInstance(MobEffects.GLOWING, 40, 0, false, false));
        line(p.serverLevel(), ParticleTypes.END_ROD, p.getEyePosition().add(p.getLookAngle().scale(1.5)), t.getBoundingBox().getCenter(), 30);
        sound(p, SoundEvents.AMETHYST_BLOCK_CHIME, 1.5F, 1.6F);
        return true;
    }

    /** R - Sao Choi: thien thach lon (24 sat thuong, ban kinh 6), roi cham de co the ne. */
    public static void starfallR(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        Vec3 target = AimUtil.aimPoint(level, p, 48);
        Vec3 start = target.add(p.getLookAngle().multiply(1, 0, 1).normalize().scale(-14)).add(0, 34, 0);
        MeteorEntity m = new MeteorEntity(level, p);
        m.setBig();
        m.setPos(start);
        m.setDeltaMovement(target.subtract(start).normalize().scale(1.2));
        level.addFreshEntity(m);
        for (int i = 0; i < 30; i++) {
            double a = Math.PI * 2 * i / 30;
            level.sendParticles(ParticleTypes.FLAME, target.x + Math.cos(a) * 6, target.y + 0.2, target.z + Math.sin(a) * 6, 1, 0, 0, 0, 0);
        }
        sound(p, SoundEvents.ENDER_DRAGON_GROWL, 1.2F, 0.6F);
    }

    // ================================================================== Long Nha Dao
    /** G - Long Tuc: phun lua rong hinh non 6 block. */
    public static boolean dragonG(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        for (LivingEntity e : cone(p, 6, 70)) {
            e.hurt(atk(p), 6.0F);
            e.setSecondsOnFire(5);
        }
        Vec3 eye = p.getEyePosition(), look = p.getLookAngle();
        for (int i = 0; i < 80; i++) {
            Vec3 d = look.yRot((float) Math.toRadians((level.random.nextDouble() - 0.5) * 60)).xRot((float) Math.toRadians((level.random.nextDouble() - 0.5) * 30));
            Vec3 o = eye.add(look.scale(1.5)).subtract(0, 0.3, 0);
            level.sendParticles(i % 3 == 0 ? ParticleTypes.DRAGON_BREATH : ParticleTypes.FLAME, o.x, o.y, o.z, 0, d.x, d.y, d.z, 0.45);
        }
        sound(p, SoundEvents.ENDER_DRAGON_SHOOT, 1.2F, 1.0F);
        return true;
    }

    /** R - Lien Tram Long: lao chem lan luot 3 ke dich gan nhat (9 sat thuong, dot chay). */
    public static void dragonR(ServerPlayer p, ItemStack s) {
        List<LivingEntity> targets = Skills.enemies(p, 12);
        for (int i = 0; i < Math.min(3, targets.size()); i++) {
            LivingEntity t = targets.get(i);
            Skills.later(i * 7, () -> {
                if (!p.isAlive() || !t.isAlive()) return;
                ServerLevel level = p.serverLevel();
                Vec3 behind = t.position().add(t.position().subtract(p.position()).multiply(1, 0, 1).normalize().scale(1.2));
                level.sendParticles(ParticleTypes.FLAME, p.getX(), p.getY(1.0), p.getZ(), 20, 0.3, 0.6, 0.3, 0.05);
                safeTeleport(p, new Vec3(behind.x, t.getY(), behind.z));
                t.hurt(atk(p), 9.0F);
                t.setSecondsOnFire(4);
                level.sendParticles(ParticleTypes.SWEEP_ATTACK, t.getX(), t.getY(0.6), t.getZ(), 2, 0.3, 0.3, 0.3, 0);
            });
        }
        sound(p, SoundEvents.ENDER_DRAGON_GROWL, 0.8F, 1.4F);
    }

    // ================================================================== Hoa Nguc Dai Kiem
    /** G - Hoa Thuan: 4 giay giam sat thuong (Khang cu), ke danh ban bi dot. */
    public static boolean infernoG(ServerPlayer p, ItemStack s) {
        p.getPersistentData().putLong(SHIELD, p.level().getGameTime() + 80);
        p.addEffect(new MobEffectInstance(MobEffects.DAMAGE_RESISTANCE, 80, 0));
        p.serverLevel().sendParticles(ParticleTypes.FLAME, p.getX(), p.getY(1.0), p.getZ(), 50, 0.6, 1.0, 0.6, 0.02);
        sound(p, SoundEvents.FIRECHARGE_USE, 1.2F, 0.6F);
        return true;
    }

    /** R - Phuong Hoang Tai Sinh: vong lua 16 sat thuong quanh 7 block, hoi 6 mau. */
    public static void infernoR(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        for (LivingEntity e : Skills.enemies(p, 7)) {
            e.hurt(atk(p), 16.0F);
            e.setSecondsOnFire(6);
            Vec3 away = e.position().subtract(p.position()).multiply(1, 0, 1).normalize();
            e.setDeltaMovement(away.x * 1.1, 0.5, away.z * 1.1);
            e.hurtMarked = true;
        }
        p.heal(6.0F);
        p.addEffect(new MobEffectInstance(MobEffects.FIRE_RESISTANCE, 200, 0));
        for (double r = 1; r <= 7; r += 0.8) {
            int pts = (int) (r * 8);
            for (int i = 0; i < pts; i++) {
                double a = Math.PI * 2 * i / pts;
                level.sendParticles(ParticleTypes.FLAME, p.getX() + Math.cos(a) * r, p.getY() + 0.3, p.getZ() + Math.sin(a) * r, 1, 0, 0.1, 0, 0.03);
            }
        }
        sound(p, SoundEvents.GENERIC_EXPLODE, 1.5F, 0.6F);
    }

    // ================================================================== Bang Hai Cung
    /** G - Lien Tien Bang: ban nhanh 3 mui ten bang toa ra. */
    public static boolean tidefrostG(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        for (int i = -1; i <= 1; i++) {
            IceArrowEntity a = new IceArrowEntity(level, p);
            a.shootFromRotation(p, p.getXRot(), p.getYRot() + i * 8, 0.0F, 2.6F, 0.5F);
            a.setBaseDamage(4.0);
            a.setNova(2.5F, 4.0F);
            level.addFreshEntity(a);
        }
        sound(p, SoundEvents.ARROW_SHOOT, 1.0F, 1.4F);
        return true;
    }

    /** R - Mua Bang: 16 mui ten bang trut xuong cho ngam. */
    public static void tidefrostR(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        Vec3 target = AimUtil.aimPoint(level, p, 48);
        for (int i = 0; i < 16; i++) {
            Skills.later(i * 2, () -> {
                IceArrowEntity a = new IceArrowEntity(level, p);
                a.setPos(target.x + level.random.triangle(0, 4.5), target.y + 18 + level.random.nextDouble() * 4, target.z + level.random.triangle(0, 4.5));
                a.shoot(0, -1, 0, 2.4F, 2.0F);
                a.setBaseDamage(4.0);
                a.setNova(3.0F, 4.0F);
                level.addFreshEntity(a);
            });
        }
        sound(p, SoundEvents.AMETHYST_BLOCK_RESONATE, 2.0F, 0.5F);
    }

    // ================================================================== Truong Mau Than
    /** G - No Hoa Sinh Menh: hoi mau, hoi phuc, hap thu cho ban va dong doi (cung doi). */
    public static boolean gaiaG(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        for (Player other : level.getEntitiesOfClass(Player.class, p.getBoundingBox().inflate(8), Player::isAlive)) {
            if (other != p && !p.isAlliedTo(other)) continue;
            other.heal(other == p ? 8.0F : 6.0F);
            other.addEffect(new MobEffectInstance(MobEffects.REGENERATION, 80, 1));
            other.addEffect(new MobEffectInstance(MobEffects.ABSORPTION, 200, 0));
            level.sendParticles(ParticleTypes.HEART, other.getX(), other.getY(1.2), other.getZ(), 6, 0.4, 0.3, 0.4, 0);
        }
        for (int i = 0; i < 40; i++) {
            double a = Math.PI * 2 * i / 40;
            level.sendParticles(ParticleTypes.SPORE_BLOSSOM_AIR, p.getX() + Math.cos(a) * 3, p.getY() + 0.3, p.getZ() + Math.sin(a) * 3, 2, 0.2, 0.3, 0.2, 0);
        }
        sound(p, SoundEvents.FLOWERING_AZALEA_PLACE, 2.0F, 0.8F);
        return true;
    }

    /** R - Rung Than: 3 vong re cay, troi chan ke dich trong 8 block 1.5 giay. */
    public static void gaiaR(ServerPlayer p, ItemStack s) {
        ServerLevel level = p.serverLevel();
        int ring = 0;
        for (double r = 2.5; r <= 6.5; r += 2.0, ring++) {
            int pts = (int) (r * 4);
            for (int i = 0; i < pts; i++) {
                float a = (float) (Math.PI * 2 * i / pts);
                fang(level, p, p.getX() + Mth.cos(a) * r, p.getZ() + Mth.sin(a) * r, a, ring * 4);
            }
        }
        for (LivingEntity e : Skills.enemies(p, 8)) {
            e.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 30, 9));
            e.addEffect(new MobEffectInstance(MobEffects.POISON, 60, 0));
        }
        p.heal(4.0F);
        sound(p, SoundEvents.EVOKER_CAST_SPELL, 1.5F, 0.7F);
    }

    // ================================================================== su kien: phan don, hoa thuan, dau an
    @SubscribeEvent
    public static void onAttack(LivingAttackEvent event) {
        if (!(event.getEntity() instanceof ServerPlayer p)) return;
        long now = p.level().getGameTime();
        if (p.getPersistentData().getLong(PARRY) <= now) return;
        Entity src = event.getSource().getEntity();
        if (!(src instanceof LivingEntity attacker) || attacker == p) return;
        event.setCanceled(true);
        p.getPersistentData().remove(PARRY);
        ServerLevel level = p.serverLevel();
        if (attacker.distanceToSqr(p) < 6 * 6) {
            attacker.hurt(atk(p), 8.0F);
            Vec3 away = attacker.position().subtract(p.position()).normalize();
            attacker.knockback(0.8, -away.x, -away.z);
            level.sendParticles(ParticleTypes.SWEEP_ATTACK, attacker.getX(), attacker.getY(0.6), attacker.getZ(), 2, 0.2, 0.2, 0.2, 0);
        }
        level.sendParticles(ParticleTypes.SOUL, p.getX(), p.getY(1.0), p.getZ(), 25, 0.5, 0.6, 0.5, 0.05);
        level.playSound(null, p.blockPosition(), SoundEvents.SHIELD_BLOCK, SoundSource.PLAYERS, 1.2F, 0.6F);
    }

    @SubscribeEvent
    public static void onHurt(LivingHurtEvent event) {
        if (event.getEntity() instanceof ServerPlayer p && p.getPersistentData().getLong(SHIELD) > p.level().getGameTime()
                && event.getSource().getEntity() instanceof LivingEntity attacker && attacker != p) {
            attacker.setSecondsOnFire(4);
        }
    }

    private PvpSkills() {}
}
