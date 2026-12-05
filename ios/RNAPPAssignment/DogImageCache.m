#import "DogImageCache.h"
#import <Foundation/Foundation.h>

@implementation DogImageCache

RCT_EXPORT_MODULE(DogImageCache);

+ (BOOL)requiresMainQueueSetup {
  return NO;
}

- (NSString *)cacheDirectoryPath {
  NSArray<NSString *> *paths = NSSearchPathForDirectoriesInDomains(NSCachesDirectory, NSUserDomainMask, YES);
  NSString *cachesDir = paths.firstObject ?: NSTemporaryDirectory();
  NSString *dir = [cachesDir stringByAppendingPathComponent:@"dog_image_cache"];
  NSFileManager *fm = [NSFileManager defaultManager];
  if (![fm fileExistsAtPath:dir]) {
    [fm createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
  }
  return dir;
}

- (NSString *)sanitizedFilename:(NSString *)cacheKey {
  NSCharacterSet *allowed = [NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-"];
  NSMutableString *clean = [NSMutableString stringWithCapacity:cacheKey.length];
  for (NSUInteger i = 0; i < cacheKey.length; i++) {
    unichar c = [cacheKey characterAtIndex:i];
    if ([allowed characterIsMember:c]) {
      [clean appendFormat:@"%C", c];
    } else {
      [clean appendString:@"_"];
    }
  }
  return [clean stringByAppendingString:@".img"];
}

- (NSString *)stripFileScheme:(NSString *)path {
  if ([path hasPrefix:@"file://"]) {
    NSURL *url = [NSURL URLWithString:path];
    if (url.path.length > 0) {
      return url.path;
    }
    return [path substringFromIndex:7];
  }
  return path;
}

RCT_EXPORT_METHOD(downloadToCache:(NSString *)urlString
                  cacheKey:(NSString *)cacheKey
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSURL *url = [NSURL URLWithString:urlString];
  if (!url) {
    reject(@"E_INVALID_URL", @"Invalid image URL", nil);
    return;
  }

  NSString *destPath = [[self cacheDirectoryPath] stringByAppendingPathComponent:[self sanitizedFilename:cacheKey]];
  NSFileManager *fm = [NSFileManager defaultManager];
  if ([fm fileExistsAtPath:destPath]) {
    NSDictionary *attrs = [fm attributesOfItemAtPath:destPath error:nil];
    NSNumber *size = attrs[NSFileSize] ?: @0;
    resolve(@{
      @"localPath": [NSURL fileURLWithPath:destPath].absoluteString,
      @"byteSize": size,
    });
    return;
  }

  NSURLSessionConfiguration *config = [NSURLSessionConfiguration ephemeralSessionConfiguration];
  config.timeoutIntervalForRequest = 15.0;
  config.timeoutIntervalForResource = 25.0;
  NSURLSession *session = [NSURLSession sessionWithConfiguration:config];

  NSURLSessionDownloadTask *task = [session downloadTaskWithURL:url
    completionHandler:^(NSURL * _Nullable tempLocation, NSURLResponse * _Nullable response, NSError * _Nullable error) {
      if (error || !tempLocation) {
        reject(@"E_DOWNLOAD_FAILED", error.localizedDescription ?: @"Download failed", error);
        [session invalidateAndCancel];
        return;
      }

      if ([response isKindOfClass:[NSHTTPURLResponse class]]) {
        NSInteger status = ((NSHTTPURLResponse *)response).statusCode;
        if (status < 200 || status >= 300) {
          reject(@"E_HTTP_STATUS", [NSString stringWithFormat:@"HTTP %ld", (long)status], nil);
          [session invalidateAndCancel];
          return;
        }
      }

      NSError *moveError = nil;
      NSFileManager *innerFm = [NSFileManager defaultManager];
      [innerFm removeItemAtPath:destPath error:nil];
      BOOL moved = [innerFm moveItemAtURL:tempLocation toURL:[NSURL fileURLWithPath:destPath] error:&moveError];
      if (!moved) {
        reject(@"E_FILE_MOVE", moveError.localizedDescription ?: @"Failed to store cached image", moveError);
        [session invalidateAndCancel];
        return;
      }

      NSDictionary *attrs = [innerFm attributesOfItemAtPath:destPath error:nil];
      NSNumber *size = attrs[NSFileSize] ?: @0;
      resolve(@{
        @"localPath": [NSURL fileURLWithPath:destPath].absoluteString,
        @"byteSize": size,
      });
      [session finishTasksAndInvalidate];
    }];
  [task resume];
}

RCT_EXPORT_METHOD(fileExists:(NSString *)localPath
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSString *rawPath = [self stripFileScheme:localPath];
  BOOL exists = [[NSFileManager defaultManager] fileExistsAtPath:rawPath];
  resolve(@(exists));
}

RCT_EXPORT_METHOD(deleteFile:(NSString *)localPath
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSString *rawPath = [self stripFileScheme:localPath];
  [[NSFileManager defaultManager] removeItemAtPath:rawPath error:nil];
  resolve(nil);
}

RCT_EXPORT_METHOD(clearCacheDir:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSString *dir = [self cacheDirectoryPath];
  NSFileManager *fm = [NSFileManager defaultManager];
  [fm removeItemAtPath:dir error:nil];
  [fm createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
  resolve(nil);
}

@end
